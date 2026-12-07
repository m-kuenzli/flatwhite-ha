import { el, icon, connected, emitError, setChildren, setText, setAttr, setStyleProp, type Hass, type Entity } from './types';
import css from './dishwasher.css' with { type: 'text' };
import washerCss from './washer.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };
import compactCss from './compact.css' with { type: 'text' };
import { moreButton } from './compact';
import { illustration } from './illustrations';
import { photo as photoUrl, bindPhoto } from './photos';
import { deviceEntities, duration, num, usable, flip, hide, disable } from './appliances';

/*
 * Washing machine card (fork addition) for ConnectLife washers (Gorenje, Hisense, ASKO):
 * progress ring, time left, program / temperature / spin / mode, options, start, pause and stop.
 * It looks like the dishwasher card (it reuses its stylesheet) and finds the machine's entities
 * by translation key from one of them, so it works whatever language the entity ids are in.
 */
export interface WasherConfig {
  type?: string;
  /** Any entity of the washer, normally its status sensor (e.g. sensor.washing_machine_status). */
  entity: string;
  name?: string;
  /** Optional overrides, `domain.translation_key` → entity id, for a washer whose integration names things differently. */
  entities?: Record<string, string>;
}

/** ConnectLife translation keys for what the card shows. */
const K = {
  status: 'sensor.status', door: 'sensor.door_status', remaining: 'sensor.selected_program_remaining_time_in_minutes',
  total: 'sensor.selected_program_duration_in_minutes', delay: 'sensor.delay_start_remaining_time_in_minutes',
  temperature: 'sensor.current_temperature', energy: 'sensor.daily_energy_kwh', water: 'sensor.daily_water_consumption',
  program: 'select.selected_program_id_status', temp: 'select.selected_program_set_temperature_status',
  spin: 'select.selected_program_washing_spin_speed_rpm_status', mode: 'select.selected_program_mode_status',
  start: 'button.start', pause: 'button.pause', resume: 'button.resume', stop: 'button.stop', cancel: 'button.cancel',
};
/** The program options as toggles: translation key, label, icon. Each shows only while the program offers it. */
const OPTIONS: [string, string, string][] = [
  ['switch.selected_program_prewash_status', 'Prewash', 'mdi:numeric-1-circle-outline'],
  ['switch.extra_rinse_status', 'Extra rinse', 'mdi:water-plus-outline'],
  ['switch.selected_program_entry_steam_status', 'Steam', 'mdi:weather-fog'],
  ['switch.selected_program_anticrease_status', 'Anti-crease', 'mdi:iron-outline'],
  ['switch.selected_program_water_pluse_status', 'Water+', 'mdi:water-outline'],
  ['switch.selected_program_rinse_hold_status', 'Rinse hold', 'mdi:pause-circle-outline'],
  ['switch.child_lock_setting_status', 'Child lock', 'mdi:lock-outline'],
];
const STATE: Record<string, string> = {
  standby: 'Standby', program_select: 'Ready', running: 'Washing', pause: 'Paused', add_clothes: 'Add laundry',
  error: 'Error', service: 'Service mode', production: 'Factory mode', delayed: 'Delayed start',
};
const PROGRAMS: Record<string, string> = {
  eco_40_60: 'Eco 40-60', white_cotton: 'Cotton', color: 'Colour', wool_manual: 'Wool / hand wash', mix_synthetic: 'Mixed',
  allergy_safe: 'Allergy care', speed_14: "Quick 14'", power_39: "Power 39'", normal_wash: 'Normal', spinning_draining: 'Spin / drain',
  rinsing_softening: 'Rinse', drum_clean: 'Drum clean', tights_stockings: 'Tights', steam_refresh: 'Steam refresh',
};
const CONFIRM_MS = 4000;

/** "eco_40_60" → "Eco 40-60", "1400_rpm" → "1400 rpm", "40_c" → "40°", anything else tidied up. */
export function optionName(option: string) {
  if (PROGRAMS[option]) return PROGRAMS[option];
  if (/^\d+_rpm$/.test(option)) return option === '0_rpm' ? 'No spin' : option.replace('_rpm', ' rpm');
  if (/^\d+_c$/.test(option)) return option.replace('_c', '°');
  return option.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** What the washer is doing, worked out from its entities. `get` looks one up by translation key. */
export function washerState(get: (key: string) => Entity | undefined, now = Date.now()) {
  const raw = get(K.status)?.state ?? 'unavailable';
  const delay = num(get(K.delay));
  const status = raw !== 'running' && raw !== 'pause' && delay > 0 ? 'delayed' : raw;
  const running = status === 'running' || status === 'pause' || status === 'add_clothes';
  const remaining = num(get(K.remaining)), total = num(get(K.total));
  const progress = running && total > 0 && remaining >= 0 ? Math.max(0, Math.min(100, Math.round((1 - remaining / total) * 100))) : NaN;
  const finish = running && remaining >= 0 ? new Date(now + remaining * 60000) : undefined;
  return { status, label: STATE[status] ?? (status === 'unavailable' ? 'Unavailable' : optionName(status)), running, remaining, total, delay, progress, finish };
}

export class FlatwhiteWasherCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: WasherConfig = { entity: '' };
  private data?: Hass;
  private nodes: Record<string, HTMLElement> = {};
  private selects: { key: string; select: HTMLSelectElement; wrap: HTMLElement }[] = [];
  private optionButtons: { key: string; button: HTMLButtonElement }[] = [];
  private busy = false;
  private confirmStop = 0;
  private confirmTimer?: ReturnType<typeof setTimeout>;

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.applyAppearance(); }

  setConfig(config: WasherConfig) {
    if (!config.entity) throw new Error('Set one of the washer\'s entities, e.g. its status sensor.');
    this.config = { ...config };
    this.build();
    this.update();
  }
  set hass(value: Hass) { this.data = value; this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.build(); this.update(); }
  disconnectedCallback() { if (this.confirmTimer) clearTimeout(this.confirmTimer); }
  getCardSize() { return 5; }
  getGridOptions() { return { columns: 12, rows: 4, min_columns: 6, min_rows: 3 }; }

  /** The entity id for a translation key: the YAML's override, else the one on the washer's device. */
  private eid(key: string) { return this.config.entities?.[key] ?? deviceEntities(this.data, this.config.entity)[key]; }
  private e(key: string): Entity | undefined { const id = this.eid(key); return id ? this.data?.states[id] : undefined; }

  private applyAppearance() {
    const card = this.nodes.card;
    if (!card) return;
    const dark = this.getAttribute('appearance') === 'dark';
    card.classList.toggle('dark', dark);
    card.classList.toggle('light', !dark);
  }

  private build() {
    if (this.nodes.card || !this.config.entity) return;
    const style = el('style');
    style.textContent = css + washerCss + glass + compactCss;
    const card = el('article', 'dishwasher washer light');
    this.nodes.card = card;

    const head = el('header');
    const ring = el('div', 'ring');
    ring.setAttribute('role', 'img');
    this.nodes.ring = ring;
    const ringIcon = el('span', 'ring-icon');
    ringIcon.append(icon('mdi:washing-machine'));
    this.nodes.percent = el('span', 'ring-percent');
    ring.append(ringIcon, this.nodes.percent);
    const titles = el('div', 'titles');
    this.nodes.name = el('h2');
    this.nodes.status = el('p', 'status');
    this.nodes.detail = el('p', 'detail');
    titles.append(this.nodes.name, this.nodes.status, this.nodes.detail);
    this.nodes.door = el('span', 'chip');
    head.append(ring, titles, this.nodes.door);

    const stage = el('div', 'stage');
    const product = el('img', 'product');
    const glyph = illustration('washer'); // fork: a drawing until there is a photo
    bindPhoto(product, photoUrl('washer.webp'), glyph);
    product.alt = '';
    stage.append(product, glyph);

    // Program, temperature, spin and mode: dropdowns, since a washer has dozens of programs.
    const settings = el('div', 'settings');
    for (const [key, label] of [[K.program, 'Program'], [K.temp, 'Temperature'], [K.spin, 'Spin'], [K.mode, 'Mode']]) {
      const wrap = el('label', key === K.program ? 'setting wide' : 'setting');
      const select = el('select');
      select.setAttribute('aria-label', label);
      select.addEventListener('change', () => { const id = this.eid(key); if (id) void this.call('select', 'select_option', { entity_id: id, option: select.value }); });
      wrap.append(el('span', '', label), select);
      this.selects.push({ key, select, wrap });
      settings.append(wrap);
    }

    const options = el('div', 'options');
    for (const [key, label, glyph] of OPTIONS) {
      const b = el('button', 'option');
      b.type = 'button';
      b.append(icon(glyph), el('span', '', label));
      b.addEventListener('click', () => {
        const id = this.eid(key);
        if (id) void this.call('switch', this.e(key)?.state === 'on' ? 'turn_off' : 'turn_on', { entity_id: id });
      });
      this.optionButtons.push({ key, button: b });
      options.append(b);
    }
    this.nodes.options = options;

    const actions = el('div', 'actions');
    this.nodes.start = el('button', 'primary');
    (this.nodes.start as HTMLButtonElement).type = 'button';
    this.nodes.start.addEventListener('click', () => void this.primary());
    this.nodes.stop = el('button', 'secondary');
    (this.nodes.stop as HTMLButtonElement).type = 'button';
    this.nodes.stop.addEventListener('click', () => void this.stop());
    actions.append(this.nodes.start, this.nodes.stop);

    this.nodes.stats = el('p', 'stats');
    this.nodes.error = el('p', 'error');
    this.nodes.error.setAttribute('role', 'alert');
    this.nodes.error.hidden = true;

    card.append(head, stage, settings, options, actions, this.nodes.stats, this.nodes.error, moreButton(card));
    this.root.replaceChildren(style, card);
    this.applyAppearance();
  }

  private async call(domain: string, service: string, data: Record<string, unknown>) {
    if (this.busy || !this.data) return;
    this.busy = true;
    this.setError('');
    this.update();
    try {
      await this.data.callService(domain, service, data);
    } catch (err) {
      const message = `The washer didn't respond: ${(err as Error)?.message || 'try again'}`;
      this.setError(message);
      emitError(this, message);
    } finally {
      this.busy = false;
      this.update();
    }
  }

  /** The big button: Start when idle, Pause while washing, Resume when paused, whichever the machine offers now. */
  private primaryKey() {
    const s = washerState((k) => this.e(k));
    if (s.status === 'pause' || s.status === 'add_clothes') return K.resume;
    if (s.running) return K.pause;
    return K.start;
  }
  private primary() { const id = this.eid(this.primaryKey()); return id ? this.call('button', 'press', { entity_id: id }) : undefined; }

  /** Stop asks for a second tap within four seconds: a wash stopped by accident can't be resumed. */
  private stop() {
    if (Date.now() - this.confirmStop > CONFIRM_MS) {
      this.confirmStop = Date.now();
      if (this.confirmTimer) clearTimeout(this.confirmTimer);
      this.confirmTimer = setTimeout(() => { this.confirmStop = 0; this.update(); }, CONFIRM_MS);
      this.update();
      return;
    }
    this.confirmStop = 0;
    const id = usable(this.e(K.stop)) || this.e(K.stop)?.state === 'unknown' ? this.eid(K.stop) : this.eid(K.cancel);
    return id ? this.call('button', 'press', { entity_id: id }) : undefined;
  }

  private setError(message: string) {
    if (!this.nodes.error) return;
    setText(this.nodes.error, message);
    this.nodes.error.hidden = !message;
  }

  private update() {
    if (!this.nodes.card || !this.data) return;
    const n = this.nodes;
    const live = connected(this.data);
    const s = washerState((k) => this.e(k));
    /** A button entity can be pressed when it exists and isn't unavailable (a button's state is "unknown" until first pressed). */
    const pressable = (key: string) => { const b = this.e(key); return !!b && b.state !== 'unavailable'; };

    setText(n.name, this.config.name || 'Washer');
    setAttr(n.card, 'data-state', s.status);
    const program = this.e(K.program);
    setText(n.status, [s.label, s.running && usable(program) ? optionName(program!.state) : ''].filter(Boolean).join(' · '));

    let detail = '';
    if (s.running && s.finish && s.remaining >= 0) {
      const at = new Intl.DateTimeFormat(this.data.locale?.language || navigator.language, { hour: '2-digit', minute: '2-digit' }).format(s.finish);
      detail = `${duration(Math.round(s.remaining))} left · done at ${at}`;
    } else if (s.status === 'delayed') detail = `Starts in ${duration(Math.round(s.delay))}`;
    else if (s.status === 'program_select' && s.total > 0) detail = `Takes ${duration(Math.round(s.total))}`;
    setText(n.detail, detail);
    hide(n.detail, !detail);

    const pct = Number.isNaN(s.progress) ? 0 : s.progress;
    setStyleProp(n.ring, '--p', String(pct));
    flip(n.ring, 'show-percent', s.running && !Number.isNaN(s.progress));
    hide(n.ring, !s.running && s.status !== 'delayed');
    setText(n.percent, `${Math.round(pct)}%`);
    setAttr(n.ring, 'aria-label', s.running ? `${Math.round(pct)}% done` : s.label);

    const door = this.e(K.door)?.state;
    setText(n.door, door === 'open' ? 'Door open' : door === 'locked' ? 'Locked' : door === 'closed' ? 'Door closed' : '');
    hide(n.door, !n.door.textContent);
    flip(n.door, 'warn', door === 'open' && s.running);

    // Dropdowns: options rebuilt only when the list changes; hidden while the machine doesn't offer one.
    for (const { key, select, wrap } of this.selects) {
      const e = this.e(key);
      const options: string[] = e?.attributes.options ?? [];
      hide(wrap, !usable(e) || !options.length);
      const sig = options.join('|');
      if (select.dataset.sig !== sig) {
        select.dataset.sig = sig;
        select.replaceChildren(...options.map((o) => { const opt = el('option', '', optionName(o)); opt.value = o; return opt; }));
      }
      if (usable(e) && select.value !== e!.state && !select.matches(':focus')) select.value = e!.state;
      disable(select, s.running || this.busy || !live);
    }

    for (const { key, button } of this.optionButtons) {
      const sw = this.e(key);
      // Child lock stays usable mid-wash; the program options only before the start.
      const always = key.includes('child_lock');
      hide(button, !usable(sw));
      const on = sw?.state === 'on';
      flip(button, 'selected', on);
      setAttr(button, 'aria-pressed', String(on));
      disable(button, (!always && s.running) || this.busy || !live || !usable(sw));
    }
    hide(n.options, this.optionButtons.every(({ button }) => button.hidden));

    const pk = this.primaryKey();
    const startBtn = n.start as HTMLButtonElement;
    const startLabel = pk === K.resume ? 'Resume' : pk === K.pause ? 'Pause' : 'Start';
    setChildren(startBtn, startLabel, () => [icon(pk === K.pause ? 'mdi:pause' : 'mdi:play'), el('span', '', startLabel)]);
    disable(startBtn, this.busy || !live || !pressable(pk) || (pk === K.start && (door === 'open' || s.status === 'unavailable')));

    const confirming = Date.now() - this.confirmStop < CONFIRM_MS;
    const stopBtn = n.stop as HTMLButtonElement;
    const stopLabel = confirming ? 'Tap to stop' : 'Stop';
    setChildren(stopBtn, stopLabel, () => [icon('mdi:stop'), el('span', '', stopLabel)]);
    flip(stopBtn, 'confirm', confirming);
    disable(stopBtn, !(s.running || s.status === 'delayed') || this.busy || !live || !(pressable(K.stop) || pressable(K.cancel)));

    // Today's use, and the water temperature while washing.
    const kwh = num(this.e(K.energy)), litres = num(this.e(K.water)), temp = num(this.e(K.temperature));
    const stats = [
      Number.isFinite(kwh) || Number.isFinite(litres) ? `Today ${[Number.isFinite(kwh) ? `${kwh.toFixed(1)} kWh` : '', Number.isFinite(litres) ? `${Math.round(litres)} L` : ''].filter(Boolean).join(' · ')}` : '',
      s.running && Number.isFinite(temp) ? `Water ${Math.round(temp)}°` : '',
    ].filter(Boolean).join(' · ');
    setText(n.stats, stats);
    hide(n.stats, !stats);
  }
}
