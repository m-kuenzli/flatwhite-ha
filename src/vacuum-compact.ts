import { el, icon, connected, emitError, setChildren, setText, setAttr, type Hass, type Entity } from './types';
import css from './dishwasher.css' with { type: 'text' };
import robotCss from './vacuum-compact.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };
import compactCss from './compact.css' with { type: 'text' };
import { moreButton } from './compact';
import { illustration } from './illustrations';
import { photo as photoUrl, bindPhoto } from './photos';
import { deviceClasses, flip, hide, disable, usable } from './appliances';

/*
 * Compact robot vacuum tile (fork addition), for vacuums without a live map: a Roborock S5 through
 * Xiaomi Home, an Ecovacs, anything Home Assistant's vacuum entity covers. It looks like the washer tile:
 * picture, status and battery, Start / Stop and Dock, and under "More" Find and the suction level.
 * The original card (vacuum.ts) stays for Dreame vacuums with their map and rooms; home.ts picks one.
 */
export interface RobotConfig { type?: string; entity: string; name?: string; }

/** Home Assistant's vacuum features (VacuumEntityFeature). */
const F = { pause: 4, stop: 8, home: 16, fan: 32, locate: 512, start: 8192 };

const STATUS: Record<string, string> = {
  cleaning: 'Cleaning', docked: 'Docked', returning: 'Heading home', paused: 'Paused', idle: 'Idle',
  error: 'Needs attention', unavailable: 'Unavailable', unknown: 'Unknown',
};
/** Words that tell a suction select from the device's other selects. */
const SUCTION = /^(silent|quiet|basic|standard|balanced|normal|strong|turbo|max|max\+|full ?speed|gentle|medium|high|low|off)$/i;

/** "Staubi Staubi" → "Staubi": Home Assistant joins device and entity name, which are often the same. */
export function tidyName(name: string) {
  const words = name.trim().split(/\s+/);
  const half = words.length / 2;
  if (words.length % 2 === 0 && words.slice(0, half).join(' ') === words.slice(half).join(' ')) return words.slice(0, half).join(' ');
  return name.trim();
}

/** The suction setting: the vacuum's own fan speeds, else a select on its device that lists suction levels. */
export function suction(hass: Hass | undefined, vacuum: string): { entity: string; options: string[]; current?: string; viaSelect: boolean } | undefined {
  const v = hass?.states[vacuum];
  if (!hass || !v) return undefined;
  const list = v.attributes.fan_speed_list;
  if ((Number(v.attributes.supported_features) & F.fan) && Array.isArray(list) && list.length) {
    return { entity: vacuum, options: list.map(String), current: v.attributes.fan_speed, viaSelect: false };
  }
  const device = hass.entities?.[vacuum]?.device_id;
  if (!device) return undefined;
  for (const [id, r] of Object.entries<any>(hass.entities || {})) {
    if (r?.device_id !== device || !id.startsWith('select.')) continue;
    const options: unknown = hass.states[id]?.attributes.options;
    if (Array.isArray(options) && options.length >= 2 && options.every((o) => SUCTION.test(String(o)))) {
      return { entity: id, options: options.map(String), current: hass.states[id].state, viaSelect: true };
    }
  }
  return undefined;
}

/** Battery and charging, from the vacuum itself or the sensors on its device. */
export function battery(hass: Hass | undefined, vacuum: string) {
  const v = hass?.states[vacuum];
  const classes = deviceClasses(hass, vacuum);
  const sensor = hass?.states[classes['sensor.battery']];
  const level = Number(v?.attributes.battery_level ?? (usable(sensor) ? sensor!.state : NaN));
  let charging = hass?.states[classes['binary_sensor.battery_charging']]?.state === 'on';
  if (!charging && hass) {
    const device = hass.entities?.[vacuum]?.device_id;
    // Xiaomi Home: an enum sensor "Charging" / "Not Charging".
    for (const [id, r] of Object.entries<any>(hass.entities || {})) {
      if (device && r?.device_id === device && id.startsWith('sensor.') && /charging/i.test(id) && /^charging$/i.test(hass.states[id]?.state ?? '')) { charging = true; break; }
    }
  }
  return { level: Number.isFinite(level) ? level : undefined, charging };
}

/** Level names short enough for four in a row on the small tile. */
const short = (o: string) => (/^full ?speed$/i.test(o) ? 'Max' : o);

export class FlatwhiteRobotCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: RobotConfig = { entity: '' };
  private data?: Hass;
  private nodes: Record<string, HTMLElement> = {};
  private busy = false;

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.applyAppearance(); }

  setConfig(config: RobotConfig) {
    if (!config.entity?.startsWith('vacuum.')) throw new Error('Set a vacuum entity, e.g. vacuum.robot.');
    this.config = { ...config };
    this.build();
    this.update();
  }
  set hass(value: Hass) { this.data = value; this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.build(); this.update(); }
  getCardSize() { return 4; }
  getGridOptions() { return { columns: 12, rows: 3, min_columns: 6, min_rows: 2 }; }

  private applyAppearance() {
    const card = this.nodes.card;
    if (!card) return;
    const dark = this.getAttribute('appearance') === 'dark';
    flip(card, 'dark', dark);
    flip(card, 'light', !dark);
  }

  private button(cls: string, onClick: () => void) {
    const b = el('button', cls);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  private build() {
    if (this.nodes.card || !this.config.entity) return;
    const style = el('style');
    style.textContent = css + robotCss + glass + compactCss;
    const card = el('article', 'dishwasher robot light');
    this.nodes.card = card;

    const head = el('header');
    const titles = el('div', 'titles');
    this.nodes.name = el('h2');
    this.nodes.status = el('p', 'status');
    this.nodes.detail = el('p', 'detail');
    titles.append(this.nodes.name, this.nodes.status, this.nodes.detail);
    this.nodes.battery = el('span', 'chip battery');
    head.append(titles, this.nodes.battery);

    const stage = el('div', 'stage');
    const product = el('img', 'product');
    const glyph = illustration('vacuum');
    bindPhoto(product, photoUrl('vacuum.webp'), glyph);
    product.alt = '';
    stage.append(product, glyph);

    const actions = el('div', 'actions');
    this.nodes.start = this.button('primary', () => void this.primary());
    this.nodes.dock = this.button('secondary', () => void this.call('vacuum', 'return_to_base', { entity_id: this.config.entity }));
    actions.append(this.nodes.start, this.nodes.dock);

    // Under "More": find the robot, and the suction level as one row of chips.
    const options = el('div', 'options');
    this.nodes.locate = this.button('option', () => void this.call('vacuum', 'locate', { entity_id: this.config.entity }));
    this.nodes.locate.append(icon('mdi:map-marker-question-outline'), el('span', '', 'Find'));
    this.nodes.levels = el('div', 'levels');
    this.nodes.levels.setAttribute('role', 'group');
    this.nodes.levels.setAttribute('aria-label', 'Suction');
    options.append(this.nodes.locate, this.nodes.levels);
    this.nodes.options = options;

    this.nodes.error = el('p', 'error');
    this.nodes.error.setAttribute('role', 'alert');
    this.nodes.error.hidden = true;

    card.append(head, stage, actions, options, this.nodes.error, moreButton(card));
    this.root.replaceChildren(style, card);
    this.applyAppearance();
  }

  private get vac(): Entity | undefined { return this.data?.states[this.config.entity]; }
  private has(feature: number) { return (Number(this.vac?.attributes.supported_features) & feature) !== 0; }

  private async call(domain: string, service: string, data: Record<string, unknown>) {
    if (this.busy || !this.data) return;
    this.busy = true;
    this.setError('');
    this.update();
    try {
      await this.data.callService(domain, service, data);
    } catch (err) {
      const message = `The vacuum didn't respond: ${(err as Error)?.message || 'try again'}`;
      this.setError(message);
      emitError(this, message);
    } finally {
      this.busy = false;
      this.update();
    }
  }

  /** Start when idle; while cleaning, Pause where the robot can, else Stop (the S5 has no pause through Xiaomi Home). */
  private primaryAction(): ['start' | 'pause' | 'stop', string, string] {
    const state = this.vac?.state;
    if (state === 'cleaning' || state === 'returning') return this.has(F.pause) ? ['pause', 'Pause', 'mdi:pause'] : ['stop', 'Stop', 'mdi:stop'];
    return ['start', state === 'paused' ? 'Resume' : 'Start', 'mdi:play'];
  }
  private primary() { return this.call('vacuum', this.primaryAction()[0], { entity_id: this.config.entity }); }

  private setError(message: string) {
    if (!this.nodes.error) return;
    setText(this.nodes.error, message);
    hide(this.nodes.error, !message);
  }

  private update() {
    if (!this.nodes.card || !this.data) return;
    const n = this.nodes, hass = this.data, v = this.vac, live = connected(hass);
    const state = v?.state ?? 'unavailable';
    const device = hass.devices?.[hass.entities?.[this.config.entity]?.device_id];
    setText(n.name, this.config.name || tidyName(String(device?.name_by_user || device?.name || v?.attributes.friendly_name || 'Robot vacuum')));
    setAttr(n.card, 'data-state', state);

    const { level, charging } = battery(hass, this.config.entity);
    const s = suction(hass, this.config.entity);
    setText(n.status, state === 'docked' && charging ? 'Charging' : STATUS[state] ?? state.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));
    const detail = state === 'cleaning' && s?.current && usable({ state: s.current } as Entity) ? `Suction ${short(s.current)}` : '';
    setText(n.detail, detail);
    hide(n.detail, !detail);
    setText(n.battery, level === undefined ? '' : `${Math.round(level)}%${charging ? ' ⚡' : ''}`);
    hide(n.battery, level === undefined);
    flip(n.battery, 'warn', level !== undefined && level < 20 && !charging);

    const [, label, glyph] = this.primaryAction();
    const start = n.start as HTMLButtonElement;
    setChildren(start, label, () => [icon(glyph), el('span', '', label)]);
    disable(start, this.busy || !live || state === 'unavailable' || state === 'error' && !this.has(F.start));
    const dock = n.dock as HTMLButtonElement;
    setChildren(dock, 'dock', () => [icon('mdi:home-import-outline'), el('span', '', 'Dock')]);
    hide(dock, !this.has(F.home));
    disable(dock, this.busy || !live || state === 'docked' || state === 'returning' || state === 'unavailable');

    hide(n.locate, !this.has(F.locate));
    disable(n.locate as HTMLButtonElement, this.busy || !live || state === 'unavailable');
    setChildren(n.levels, JSON.stringify(s?.options ?? []), () => (s?.options ?? []).map((o) => {
      const b = this.button('level', () => {
        const now = suction(this.data, this.config.entity);
        if (!now) return;
        void (now.viaSelect
          ? this.call('select', 'select_option', { entity_id: now.entity, option: o })
          : this.call('vacuum', 'set_fan_speed', { entity_id: this.config.entity, fan_speed: o }));
      });
      b.dataset.level = o;
      b.textContent = short(o);
      if (short(o) !== o) b.title = o;
      return b;
    }));
    for (const b of n.levels.children as HTMLCollectionOf<HTMLButtonElement>) {
      const on = b.dataset.level === s?.current;
      flip(b, 'selected', on);
      setAttr(b, 'aria-pressed', String(on));
      disable(b, this.busy || !live || state === 'unavailable');
    }
    hide(n.levels, !s);
    hide(n.options, n.locate.hidden && !s);
  }
}
