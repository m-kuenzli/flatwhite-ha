import css from './heating.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };
import { flip } from './appliances';
import { connected, el, emitError, icon, moreInfo, setAttr, setChildren, setText, type Hass } from './types';

/*
 * Heating (fork addition): every room's temperature in one strip, with − and + for the thermostat.
 * Rooms come from thermostats (`climate.*`) in an area. A room without one shows the temperature sensor
 * chosen for its area in Home Assistant, to read only.
 */
export interface HeatingRoom { entity: string; name: string; area: string; current?: number; target?: number; humidity?: number; min: number; max: number; step: number; warming: boolean; problem: boolean; online: boolean; }

const number = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));

/** The rooms with a temperature. `area` narrows it to one room's page. */
export function heatingRooms(hass: Hass | undefined, exclude: string[] = [], area?: string): HeatingRoom[] {
  if (!hass) return [];
  const reg = hass.entities ?? {}, devices = hass.devices ?? {}, areas = hass.areas ?? {};
  const out: HeatingRoom[] = [];
  for (const [entity, e] of Object.entries(hass.states)) {
    if (!entity.startsWith('climate.') || exclude.includes(entity) || reg[entity]?.hidden || reg[entity]?.entity_category) continue;
    const device = devices[reg[entity]?.device_id];
    const id = reg[entity]?.area_id || device?.area_id;
    if (!id || !areas[id] || exclude.includes(id) || (area && id !== area)) continue;
    const a = e.attributes, current = number(a.current_temperature), target = number(a.temperature);
    const online = e.state !== 'unavailable' && e.state !== 'unknown';
    out.push({
      entity, area: id, current, target, online, humidity: number(a.current_humidity),
      // A Homematic group can heat more rooms than its area says ("Ess/Wohnbereich"): it goes by its own name.
      name: a.model_type === 'HmIP-Heating-Group' ? device?.name_by_user || device?.name || areas[id].name : areas[id].name,
      min: number(a.min_temp) ?? 5, max: number(a.max_temp) ?? 30, step: number(a.target_temp_step) ?? .5,
      warming: online && (a.hvac_action ? a.hvac_action === 'heating' : e.state !== 'off' && target !== undefined && current !== undefined && target - current >= .5),
      problem: !!a.group_member_unreachable,
    });
  }
  for (const a of Object.values<any>(areas)) {
    const entity = a.temperature_entity_id, e = entity && hass.states[entity];
    if (!e || exclude.includes(entity) || exclude.includes(a.area_id) || (area && a.area_id !== area) || out.some((r) => r.area === a.area_id)) continue;
    const current = number(e.state);
    out.push({ entity, area: a.area_id, name: a.name, current, humidity: number(hass.states[a.humidity_entity_id]?.state), min: 0, max: 0, step: 0, warming: false, problem: false, online: current !== undefined });
  }
  return out.sort((x, y) => x.name.localeCompare(y.name));
}

/** The next target from `from`, one step up (1) or down (-1), kept within what the thermostat takes. */
export function nextTarget(r: Pick<HeatingRoom, 'min' | 'max' | 'step'>, from: number, way: 1 | -1) {
  return Math.min(r.max, Math.max(r.min, Math.round((from + way * r.step) / r.step) * r.step));
}

interface Config { exclude?: string[]; area?: string; }
interface Cell { box: HTMLElement; now: HTMLElement; detail: HTMLElement; target?: HTMLElement; minus?: HTMLButtonElement; plus?: HTMLButtonElement; }

export class FlatwhiteHeatingCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: Config = {};
  private data?: Hass;
  private card = el('article', 'weather heating light');
  private cells = new Map<string, Cell>();
  /** What was just tapped, shown at once; sent when the tapping stops, dropped when Home Assistant agrees or after a while. */
  private wanted = new Map<string, { value: number; timer?: ReturnType<typeof setTimeout>; until: number }>();

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.update(); }
  setConfig(config: Config) { this.config = { ...config }; this.update(); }
  set hass(value: Hass) { this.data = value; this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.update(); }
  getCardSize() { return 2; }

  private cell(r: HeatingRoom): Cell {
    const box = el('div', 'room');
    const open = el('button', 'open');
    open.type = 'button';
    open.addEventListener('click', () => moreInfo(this, r.entity));
    const now = el('span', 'now'), detail = el('span', 'detail');
    open.append(el('span', 'name', r.name), now, detail);
    box.append(open);
    const c: Cell = { box, now, detail };
    if (r.step) {
      const row = el('div', 'set');
      const press = (way: 1 | -1, glyph: string, label: string) => {
        const b = el('button', 'step');
        b.type = 'button';
        b.setAttribute('aria-label', `${r.name}: ${label}`);
        b.append(icon(glyph));
        b.addEventListener('click', () => this.nudge(r.entity, way));
        return b;
      };
      c.minus = press(-1, 'mdi:minus', 'cooler');
      c.plus = press(1, 'mdi:plus', 'warmer');
      c.target = el('span', 'target');
      row.append(c.minus, c.target, c.plus);
      box.append(row);
    }
    return c;
  }

  private nudge(entity: string, way: 1 | -1) {
    const r = heatingRooms(this.data, this.config.exclude).find((x) => x.entity === entity);
    const from = this.wanted.get(entity)?.value ?? r?.target;
    if (!r || from === undefined) return;
    clearTimeout(this.wanted.get(entity)?.timer);
    const value = nextTarget(r, from, way);
    // Several taps in a row go out as one command: battery thermostats and their radio quota are slow.
    const timer = setTimeout(() => void this.send(entity, value), 900);
    this.wanted.set(entity, { value, timer, until: Date.now() + 30000 });
    this.update();
  }
  private async send(entity: string, value: number) {
    const w = this.wanted.get(entity);
    if (w) w.timer = undefined;
    try { await this.data!.callService('climate', 'set_temperature', { entity_id: entity, temperature: value }); }
    catch { this.wanted.delete(entity); emitError(this, "The thermostat didn't respond. Please try again."); this.update(); }
  }

  private update() {
    if (!this.data) return;
    if (!this.root.childElementCount) {
      const style = el('style');
      style.textContent = css + glass;
      this.root.append(style, this.card);
    }
    const dark = this.getAttribute('appearance') === 'dark';
    flip(this.card, 'dark', dark);
    flip(this.card, 'light', !dark);
    const rooms = heatingRooms(this.data, this.config.exclude, this.config.area);
    setChildren(this.card, JSON.stringify(rooms.map((r) => [r.entity, r.name, !!r.step])), () => {
      this.cells.clear();
      return rooms.map((r) => { const c = this.cell(r); this.cells.set(r.entity, c); return c.box; });
    });
    const format = (v: number | undefined, digits: number) => v === undefined ? '—' : `${new Intl.NumberFormat(this.data!.locale?.language, { minimumFractionDigits: digits, maximumFractionDigits: 1 }).format(v)}°`;
    for (const r of rooms) {
      const c = this.cells.get(r.entity)!;
      const w = this.wanted.get(r.entity);
      if (w && !w.timer && (r.target === w.value || Date.now() > w.until)) this.wanted.delete(r.entity);
      const target = this.wanted.get(r.entity)?.value ?? r.target;
      const cls = `room${r.warming ? ' warming' : ''}${r.problem || !r.online ? ' problem' : ''}`;
      if (c.box.className !== cls) c.box.className = cls;
      setText(c.now, format(r.online ? r.current : undefined, 1));
      setText(c.detail, !r.online ? 'Offline' : r.problem ? 'Check' : r.warming ? 'Heating' : r.humidity !== undefined ? `${Math.round(r.humidity)}%` : '');
      const title = r.problem ? 'One of the thermostats in this room is offline' : r.humidity !== undefined ? `Humidity ${Math.round(r.humidity)}%` : '';
      if (c.detail.title !== title) c.detail.title = title;
      if (!c.target) continue;
      setText(c.target, format(target, 0));
      setAttr(c.target, 'aria-label', `Target ${format(target, 0)}`);
      const off = !r.online || !connected(this.data) || target === undefined;
      for (const [b, end] of [[c.minus!, target! <= r.min], [c.plus!, target! >= r.max]] as const) if (b.disabled !== (off || end)) b.disabled = off || end;
    }
  }
}
