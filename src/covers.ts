import css from './covers.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };
import { disable, flip } from './appliances';
import { connected, el, emitError, icon, moreInfo, setAttr, setChildren, setText, syncRange, type Hass } from './types';

/*
 * Shutters (fork addition): roller shutters, blinds and awnings (`cover.*`).
 * On the overview a small tile: how many are open, and up / down for all of them and for each floor.
 * On a room's page one cell per shutter with up, stop and down, and a slider where it knows its position.
 * Radio shutters (everHome) often only know the last command, so the state is what Home Assistant believes.
 */
export interface Shutter {
  entity: string; name: string; area?: string; floor?: string; floorName?: string;
  state: string; position?: number; open: boolean; online: boolean;
  canOpen: boolean; canClose: boolean; canStop: boolean; canPosition: boolean;
}

/** Home Assistant's cover features (CoverEntityFeature). */
const F = { open: 1, close: 2, position: 4, stop: 8 };
/** Covers that are windows of a home, not a car's frunk or a garage door. */
const KINDS = new Set(['shutter', 'blind', 'awning', 'curtain', 'shade', '']);

/** "Rollo_Wohnzimmer_Plus2PM" → "Rollo Wohnzimmer": underscores and the relay's model name go. */
export function shutterName(name: string) {
  const tidy = name.replace(/_/g, ' ').replace(/\b(shelly\s*)?plus\s*2\s*pm\b/gi, '').replace(/\s+/g, ' ').trim();
  return tidy || name.trim();
}

/** The shutters Home Assistant knows. `area` narrows it to one room's page. */
export function shutters(hass: Hass | undefined, exclude: string[] = [], area?: string): Shutter[] {
  if (!hass) return [];
  const reg = hass.entities ?? {}, devices = hass.devices ?? {}, areas = hass.areas ?? {}, floors = hass.floors ?? {};
  const out: Shutter[] = [];
  for (const [entity, e] of Object.entries(hass.states)) {
    if (!entity.startsWith('cover.') || exclude.includes(entity) || reg[entity]?.hidden || reg[entity]?.entity_category) continue;
    const kind = String(e.attributes.device_class ?? '');
    if (!KINDS.has(kind)) continue;
    const device = devices[reg[entity]?.device_id];
    const id: string | undefined = reg[entity]?.area_id || device?.area_id || undefined;
    if (area && id !== area) continue;
    if (id && exclude.includes(id)) continue;
    const features = Number(e.attributes.supported_features) || 0;
    const raw = e.attributes.current_position;
    const position = raw === undefined || raw === null || !Number.isFinite(Number(raw)) ? undefined : Number(raw);
    const online = e.state !== 'unavailable' && e.state !== 'unknown';
    const floor: string | undefined = id ? areas[id]?.floor_id || undefined : undefined;
    out.push({
      entity, area: id, floor, floorName: floor ? floors[floor]?.name || floor : undefined,
      name: shutterName(String(e.attributes.friendly_name || entity)),
      state: e.state, position, online,
      open: online && (position !== undefined ? position > 0 : e.state !== 'closed'),
      canOpen: !!(features & F.open), canClose: !!(features & F.close), canStop: !!(features & F.stop), canPosition: !!(features & F.position),
    });
  }
  return out.sort((x, y) => x.name.localeCompare(y.name));
}

/** The floors that have shutters, top floor first (Home Assistant's floor level). */
export function shutterFloors(hass: Hass | undefined, list: Shutter[]) {
  const seen = new Map<string, { id: string; name: string; level: number }>();
  for (const s of list) if (s.floor && !seen.has(s.floor)) seen.set(s.floor, { id: s.floor, name: s.floorName || s.floor, level: Number(hass?.floors?.[s.floor]?.level ?? 0) });
  return [...seen.values()].sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
}

/** What a shutter is doing, in a word or a percentage. */
export function shutterStatus(s: Shutter) {
  if (!s.online) return 'Offline';
  if (s.state === 'opening') return 'Opening';
  if (s.state === 'closing') return 'Closing';
  if (s.position !== undefined && s.position > 0 && s.position < 100) return `${s.position}%`;
  return s.open ? 'Open' : 'Closed';
}

/** `floors`: on the overview only these floors (HA floor ids), and no All row. `name`: the tile's title. */
/** `floor`: one floor's shutters as cells, for the Rollos page ('' for those without a floor). `overview`: show the overview tile. */
export interface CoversConfig { exclude?: string[]; area?: string; name?: string; floors?: string[]; floor?: string; overview?: boolean; }
type Config = CoversConfig;
interface Cell { box: HTMLElement; status: HTMLElement; up: HTMLButtonElement; stop: HTMLButtonElement; down: HTMLButtonElement; range?: HTMLInputElement; }
interface Row { up: HTMLButtonElement; down: HTMLButtonElement; ids: () => Shutter[]; }

export class FlatwhiteCoversCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: Config = {};
  private data?: Hass;
  private card = el('article', 'weather covers light');
  private cells = new Map<string, Cell>();
  private rows: Row[] = [];
  private count = el('span', 'count');
  private body = el('div', 'body');
  private headSet = el('div', 'set head-set');

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.update(); }
  setConfig(config: Config) { this.config = { ...config }; this.update(); }
  set hass(value: Hass) { this.data = value; this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.update(); }
  getCardSize() { return 2; }

  /** On the overview with `floors`, only the shutters on those floors count. */
  private list() {
    const all = shutters(this.data, this.config.exclude, this.config.area);
    if (this.config.floor !== undefined) return all.filter((s) => (s.floor || '') === this.config.floor);
    const only = !this.config.area && this.config.floors?.length ? this.config.floors : undefined;
    return only ? all.filter((s) => s.floor && only.includes(s.floor)) : all;
  }

  private async run(service: string, list: Shutter[], data: Record<string, unknown> = {}) {
    if (!list.length) return;
    try { await this.data!.callService('cover', service, { entity_id: list.map((s) => s.entity), ...data }); }
    catch { emitError(this, "The shutters didn't respond. Please try again."); }
  }

  private press(label: string, glyph: string, action: () => void) {
    const b = el('button', 'step');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    b.append(icon(glyph));
    b.addEventListener('click', action);
    return b;
  }

  /** The overview: a row for all shutters, then one per floor. */
  private summary(list: Shutter[]) {
    this.rows = [];
    const row = (name: string, pick: () => Shutter[]) => {
      const r = el('div', 'row');
      const up = this.press(`${name}: open`, 'mdi:arrow-up', () => void this.run('open_cover', pick().filter((s) => s.canOpen && s.online)));
      const down = this.press(`${name}: close`, 'mdi:arrow-down', () => void this.run('close_cover', pick().filter((s) => s.canClose && s.online)));
      const set = el('div', 'set');
      set.append(up, down);
      r.append(el('span', 'name', name), set);
      this.rows.push({ up, down, ids: pick });
      return r;
    };
    const only = this.config.floors?.length ? this.config.floors : undefined;
    const out = only ? [] : [row('All', () => this.list())];
    for (const f of shutterFloors(this.data, list)) if (!only || only.includes(f.id)) out.push(row(f.name, () => this.list().filter((s) => s.floor === f.id)));
    return out;
  }

  /** A room's page: one cell per shutter. */
  private cell(s: Shutter): Cell {
    const box = el('div', 'shutter');
    const open = el('button', 'open');
    open.type = 'button';
    open.addEventListener('click', () => moreInfo(this, s.entity));
    const status = el('span', 'status');
    open.append(el('span', 'name', s.name), status);
    const one = () => this.list().filter((x) => x.entity === s.entity);
    const up = this.press(`${s.name}: open`, 'mdi:arrow-up', () => void this.run('open_cover', one()));
    const stop = this.press(`${s.name}: stop`, 'mdi:stop', () => void this.run('stop_cover', one()));
    const down = this.press(`${s.name}: close`, 'mdi:arrow-down', () => void this.run('close_cover', one()));
    const set = el('div', 'set');
    set.append(up, stop, down);
    box.append(open, set);
    const c: Cell = { box, status, up, stop, down };
    if (s.canPosition) {
      const range = el('input', 'position');
      range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '1';
      range.setAttribute('aria-label', `${s.name} position`);
      range.addEventListener('input', () => { setText(status, `${range.value}%`); syncRange(range); });
      range.addEventListener('change', () => void this.run('set_cover_position', one(), { position: Number(range.value) }));
      box.append(range);
      c.range = range;
    }
    return c;
  }

  private update() {
    if (!this.data) return;
    if (!this.root.childElementCount) {
      const style = el('style');
      style.textContent = css + glass;
      const head = el('header');
      // On a room's page or a floor: up and down for all of them at once, beside the title.
      this.headSet.append(
        this.press('All: open', 'mdi:arrow-up', () => void this.run('open_cover', this.list().filter((s) => s.canOpen && s.online))),
        this.press('All: close', 'mdi:arrow-down', () => void this.run('close_cover', this.list().filter((s) => s.canClose && s.online))),
      );
      head.append(icon('mdi:window-shutter'), el('h2', 'title'), this.count, this.headSet);
      this.card.append(head, this.body);
      this.root.append(style, this.card);
    }
    setText(this.root.querySelector('h2')!, this.config.name || 'Shutters');
    const dark = this.getAttribute('appearance') === 'dark';
    flip(this.card, 'dark', dark);
    flip(this.card, 'light', !dark);
    const room = !!this.config.area || this.config.floor !== undefined;
    this.headSet.hidden = !room || this.list().length < 2;
    for (const b of this.headSet.querySelectorAll('button')) disable(b, !connected(this.data));
    flip(this.card, 'room', room);
    const list = this.list();
    const off = !connected(this.data);
    const open = list.filter((s) => s.open).length, shut = list.filter((s) => s.online && !s.open).length;
    setText(this.count, list.length ? [open && `${open} open`, shut && `${shut} closed`].filter(Boolean).join(' · ') : 'None');
    if (!room) {
      setChildren(this.body, JSON.stringify([shutterFloors(this.data, list), this.config.floors]), () => this.summary(list));
      for (const r of this.rows) {
        const mine = r.ids().filter((s) => s.online);
        disable(r.up, off || !mine.some((s) => s.canOpen));
        disable(r.down, off || !mine.some((s) => s.canClose));
      }
      return;
    }
    setChildren(this.body, JSON.stringify(list.map((s) => [s.entity, s.name, s.canPosition])), () => {
      this.cells.clear();
      return list.map((s) => { const c = this.cell(s); this.cells.set(s.entity, c); return c.box; });
    });
    for (const s of list) {
      const c = this.cells.get(s.entity)!;
      setText(c.status, shutterStatus(s));
      flip(c.box, 'closed', s.online && !s.open);
      flip(c.box, 'moving', s.state === 'opening' || s.state === 'closing');
      const dead = off || !s.online;
      // Radio shutters only know the last command: both ways stay open to them.
      disable(c.up, dead || !s.canOpen || s.position === 100);
      disable(c.down, dead || !s.canClose || s.position === 0);
      disable(c.stop, dead || !s.canStop);
      if (c.range && s.position !== undefined && document.activeElement !== this && String(s.position) !== c.range.value) { c.range.value = String(s.position); syncRange(c.range); }
      if (c.range && c.range.disabled !== dead) c.range.disabled = dead;
      setAttr(c.box, 'data-state', s.state);
    }
  }
}

/** The Rollos page (map-pages.ts): one card per floor, then the shutters without a room. */
export class FlatwhiteCoversPage extends HTMLElement {
  private data?: Hass;
  private cards = new Map<string, FlatwhiteCoversCard>();
  set hass(value: Hass) { this.data = value; this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.update(); }

  private update() {
    if (!this.data) return;
    if (!this.style.display) Object.assign(this.style, { display: 'grid', gap: '14px', alignContent: 'start', height: '100%', overflowY: 'auto' });
    const list = shutters(this.data);
    const groups = shutterFloors(this.data, list).map((f) => ({ id: f.id, name: f.name }));
    if (list.some((s) => !s.floor)) groups.push({ id: '', name: 'No room' });
    const key = JSON.stringify(groups);
    if (this.dataset.key !== key) {
      this.dataset.key = key;
      this.cards.clear();
      this.replaceChildren(...groups.map((g) => {
        const c = document.createElement('flatwhite-covers-card') as FlatwhiteCoversCard;
        c.setConfig({ floor: g.id, name: g.name });
        this.cards.set(g.id, c);
        return c;
      }));
    }
    const dark = this.getAttribute('appearance') === 'dark';
    for (const c of this.cards.values()) { c.setAttribute('appearance', dark ? 'dark' : 'light'); c.hass = this.data; }
  }
  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.update(); }
}
