import { el, icon, connected, emitError, setChildren, setText, setAttr, setStyleProp, type Hass } from './types';
import css from './dishwasher.css' with { type: 'text' };
import espressoCss from './espresso.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };
import compactCss from './compact.css' with { type: 'text' };
import { illustration } from './illustrations';
import { photo as photoUrl, bindPhoto } from './photos';
import { deviceClasses, deviceEntities, duration, num, flip, hide, disable } from './appliances';

/*
 * Espresso card (fork addition) for a machine without its own integration, switched by a smart plug
 * (e.g. a Rocket on a Shelly Plug). The plug can only say "on" and how many watts flow, so the card
 * reads the rest from that: how long it's been on, an estimate of when it's warm, and whether the
 * heating element is drawing power right now.
 */
export interface EspressoConfig {
  type?: string;
  /** The plug's switch, e.g. switch.kitchen_coffee_machine. */
  entity: string;
  name?: string;
  /** Minutes the machine needs to be warm after switching on (a heat-exchanger machine: about 25). */
  warmup?: number;
  /** Above this many watts the heating element counts as on. */
  heating_watts?: number;
  /** Photo file in the photos folder (default espresso.webp). */
  photo?: string;
  /** Optional: the plug's power sensor, when it isn't on the same device. */
  power?: string;
}

/** Shelly's protection sensors and what to tell someone about each. */
const PROBLEMS: [string, string][] = [
  ['binary_sensor.overheating', 'Plug overheating'], ['binary_sensor.overpowering', 'Plug overloaded'],
  ['binary_sensor.overvoltage', 'Overvoltage'], ['binary_sensor.overcurrent', 'Overcurrent'],
];

/** The machine's phase from the plug: off, warming up (with a countdown) or ready. */
export function espressoState(state: string | undefined, lastChanged: string | undefined, watts: number, warmup = 25, heatingWatts = 300, now = Date.now()) {
  if (!state || state === 'unavailable' || state === 'unknown') return { phase: 'unavailable' as const, onFor: NaN, readyIn: NaN, progress: NaN, heating: false };
  const heating = state === 'on' && watts > heatingWatts;
  if (state !== 'on') return { phase: 'off' as const, onFor: NaN, readyIn: NaN, progress: NaN, heating };
  const since = new Date(lastChanged || '').getTime();
  const onFor = Number.isNaN(since) ? NaN : Math.max(0, (now - since) / 60000);
  if (Number.isNaN(onFor)) return { phase: 'ready' as const, onFor, readyIn: NaN, progress: NaN, heating };
  const readyIn = Math.max(0, warmup - onFor);
  return { phase: readyIn > 0 ? 'warming' as const : 'ready' as const, onFor, readyIn, progress: Math.min(100, Math.round(onFor / warmup * 100)), heating };
}

export class FlatwhiteEspressoCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: EspressoConfig = { entity: '' };
  private data?: Hass;
  private nodes: Record<string, HTMLElement> = {};
  private busy = false;
  private timer?: ReturnType<typeof setInterval>;

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.applyAppearance(); }

  setConfig(config: EspressoConfig) {
    if (!config.entity?.startsWith('switch.')) throw new Error('Set the plug\'s switch, e.g. switch.coffee_machine.');
    this.config = { ...config };
    this.build();
    this.update();
  }
  set hass(value: Hass) { this.data = value; this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.build(); this.update(); }
  disconnectedCallback() { if (this.timer) clearInterval(this.timer); this.timer = undefined; }
  getCardSize() { return 5; }
  getGridOptions() { return { columns: 12, rows: 4, min_columns: 6, min_rows: 3 }; }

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
    style.textContent = css + espressoCss + glass + compactCss;
    const card = el('article', 'dishwasher espresso light');
    this.nodes.card = card;

    const head = el('header');
    const ring = el('div', 'ring');
    ring.setAttribute('role', 'img');
    this.nodes.ring = ring;
    const ringIcon = el('span', 'ring-icon');
    ringIcon.append(icon('mdi:coffee'));
    this.nodes.percent = el('span', 'ring-percent');
    ring.append(ringIcon, this.nodes.percent);
    const titles = el('div', 'titles');
    this.nodes.name = el('h2');
    this.nodes.status = el('p', 'status');
    this.nodes.detail = el('p', 'detail');
    titles.append(this.nodes.name, this.nodes.status, this.nodes.detail);
    this.nodes.watts = el('span', 'chip');
    head.append(ring, titles, this.nodes.watts);

    const stage = el('div', 'stage');
    const product = el('img', 'product');
    const glyph = illustration('espresso'); // fork: a drawing until there is a photo
    bindPhoto(product, photoUrl(this.config.photo || 'espresso.webp'), glyph);
    product.alt = '';
    stage.append(product, glyph);

    const actions = el('div', 'actions');
    this.nodes.power = el('button', 'primary');
    (this.nodes.power as HTMLButtonElement).type = 'button';
    this.nodes.power.addEventListener('click', () => void this.toggle());
    actions.append(this.nodes.power);

    this.nodes.stats = el('p', 'stats');
    this.nodes.warnings = el('p', 'warnings');
    this.nodes.warnings.setAttribute('role', 'alert');
    this.nodes.error = el('p', 'error');
    this.nodes.error.setAttribute('role', 'alert');
    this.nodes.error.hidden = true;

    card.append(head, stage, actions, this.nodes.stats, this.nodes.warnings, this.nodes.error);
    this.root.replaceChildren(style, card);
    this.applyAppearance();
  }

  private async toggle() {
    const s = this.data?.states[this.config.entity];
    if (this.busy || !this.data || !s || s.state === 'unavailable') return;
    this.busy = true;
    this.setError('');
    this.update();
    try {
      await this.data.callService('switch', s.state === 'on' ? 'turn_off' : 'turn_on', { entity_id: this.config.entity });
    } catch (err) {
      const message = `The coffee machine didn't respond: ${(err as Error)?.message || 'try again'}`;
      this.setError(message);
      emitError(this, message);
    } finally {
      this.busy = false;
      this.update();
    }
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
    const plug = this.data.states[this.config.entity];
    const byClass = deviceClasses(this.data, this.config.entity);
    const power = this.data.states[this.config.power || byClass['sensor.power'] || ''];
    const energy = this.data.states[byClass['sensor.energy'] || ''];
    const watts = num(power);
    const s = espressoState(plug?.state, plug?.last_changed, watts, this.config.warmup ?? 25, this.config.heating_watts ?? 300);

    setText(n.name, this.config.name || 'Coffee machine');
    setAttr(n.card, 'data-state', s.phase);
    setText(n.status, { unavailable: 'Unavailable', off: 'Off', warming: 'Warming up', ready: 'Ready to brew' }[s.phase]);
    const detail = s.phase === 'warming' ? `Ready in about ${duration(Math.ceil(s.readyIn))}`
      : s.phase === 'ready' && Number.isFinite(s.onFor) ? `On for ${duration(Math.floor(s.onFor))}`
      : s.phase === 'off' ? `Switch on about ${this.config.warmup ?? 25} min before your coffee` : '';
    setText(n.detail, detail);
    hide(n.detail, !detail);

    setStyleProp(n.ring, '--p', String(s.phase === 'ready' ? 100 : Number.isFinite(s.progress) ? s.progress : 0));
    flip(n.ring, 'show-percent', s.phase === 'warming');
    hide(n.ring, s.phase === 'off' || s.phase === 'unavailable');
    setText(n.percent, `${Number.isFinite(s.progress) ? s.progress : 0}%`);
    setAttr(n.ring, 'aria-label', s.phase === 'warming' ? `${s.progress}% warm` : s.phase);

    // The live power draw: highlighted while the heating element is on.
    setText(n.watts, plug?.state === 'on' && Number.isFinite(watts) ? `${Math.round(watts)} W` : '');
    hide(n.watts, !n.watts.textContent);
    flip(n.watts, 'heat', s.heating);
    setAttr(n.watts, 'title', s.heating ? 'Heating' : 'Holding temperature');

    const on = plug?.state === 'on';
    const btn = n.power as HTMLButtonElement;
    const label = on ? 'Turn off' : 'Turn on';
    setChildren(btn, label, () => [icon('mdi:power'), el('span', '', label)]);
    flip(btn, 'on', on);
    setAttr(btn, 'aria-pressed', String(on));
    disable(btn, this.busy || !live || s.phase === 'unavailable');

    const kwh = num(energy);
    setText(n.stats, Number.isFinite(kwh) ? `${kwh.toFixed(1)} kWh used in total` : '');
    hide(n.stats, !n.stats.textContent);

    const keys = deviceEntities(this.data, this.config.entity);
    const problems = PROBLEMS.filter(([k]) => this.data!.states[keys[k] || '']?.state === 'on').map(([, text]) => text);
    setText(n.warnings, problems.join(' · '));
    hide(n.warnings, !problems.length);

    // Tick every 30 s while warming, so the countdown moves without waiting for Home Assistant.
    const ticking = s.phase === 'warming' || s.phase === 'ready';
    if (ticking && !this.timer && this.isConnected) this.timer = setInterval(() => this.update(), 30000);
    if (!ticking && this.timer) { clearInterval(this.timer); this.timer = undefined; }
  }
}
