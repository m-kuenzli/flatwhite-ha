import css from './vacuum-page.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };
import { el, emitError, setChildren, setText, type Hass } from './types';
import { flip, hide, disable } from './appliances';
import { FlatwhiteVacuumCard } from './vacuum';
import { FlatwhiteRobotCard } from './vacuum-compact';
import { illustration } from './illustrations';

/*
 * Vacuum page (fork addition): every robot vacuum on one page, each in a large card.
 *  - Dreame vacuums keep the original card (vacuum.ts) with its live map and rooms.
 *  - Others get their map, if their integration draws one (an image or camera on the vacuum's device),
 *    the rooms to tap for a targeted clean where the integration names them (Roborock: roborock.get_maps),
 *    and the controls of the compact tile (vacuum-compact.ts).
 */
export interface VacuumRoom { id: number; name: string; }

/** The vacuums to show: every vacuum entity that isn't hidden or a helper. */
export function vacuums(hass: Hass | undefined): string[] {
  if (!hass) return [];
  return Object.keys(hass.states).filter((id) => {
    if (!id.startsWith('vacuum.')) return false;
    const r = hass.entities?.[id];
    return !r || (!r.hidden && !r.hidden_by && !r.entity_category);
  }).sort();
}

/** A picture of the map: an image or camera entity on the vacuum's device, the one named "map" first. */
export function mapEntity(hass: Hass | undefined, vacuum: string): string | undefined {
  const device = hass?.entities?.[vacuum]?.device_id;
  if (!hass || !device) return undefined;
  const found = Object.entries<any>(hass.entities || {})
    .filter(([id, r]) => r?.device_id === device && /^(image|camera)\./.test(id) && !r.disabled_by && hass.states[id]?.attributes.entity_picture)
    .map(([id]) => id);
  return found.find((id) => /map/i.test(id)) ?? found[0];
}

/** Roborock's rooms from roborock.get_maps' answer: { "vacuum.x": { maps: [{ name, rooms: { "16": "Kitchen" } }] } }. */
export function roborockRooms(response: any, vacuum: string): VacuumRoom[] {
  const maps = response?.[vacuum]?.maps;
  const rooms = Array.isArray(maps) ? maps[0]?.rooms : undefined;
  if (!rooms || typeof rooms !== 'object') return [];
  return Object.entries(rooms).map(([id, name]) => ({ id: Number(id), name: String(name) }))
    .filter((r) => Number.isFinite(r.id) && r.name).sort((a, b) => a.name.localeCompare(b.name));
}

/** One vacuum that isn't a Dreame: map (or a drawing), rooms, and the controls. */
class RobotPanel {
  readonly root = el('article', 'robot-panel');
  private map = el('div', 'map');
  private picture = el('img', 'map-picture');
  private empty = el('div', 'map-empty');
  private rooms = el('div', 'rooms');
  private clean = el('button', 'clean-rooms');
  private controls = new FlatwhiteRobotCard();
  private selected = new Set<number>();
  private roomList: VacuumRoom[] = [];
  private asked = false;
  private busy = false;
  private hass?: Hass;

  constructor(private entity: string, private host: HTMLElement) {
    this.picture.alt = 'Map';
    this.empty.append(illustration('vacuum'), el('p', 'note', 'Its integration provides no map. Map and rooms appear here when it does (Dreame, Roborock).'));
    this.map.append(this.picture, this.empty);
    this.clean.type = 'button';
    this.clean.addEventListener('click', () => void this.cleanRooms());
    const side = el('div', 'side');
    this.controls.setConfig({ entity });
    this.controls.setAttribute('bare', '');
    side.append(this.controls, this.rooms, this.clean);
    this.root.append(this.map, side);
  }

  set appearance(dark: boolean) { this.controls.setAttribute('appearance', dark ? 'dark' : 'light'); }

  update(hass: Hass) {
    this.hass = hass;
    this.controls.hass = hass;
    const map = mapEntity(hass, this.entity);
    const pic = map ? String(hass.states[map]?.attributes.entity_picture ?? '') : '';
    if (pic && this.picture.getAttribute('src') !== pic) this.picture.src = pic;
    hide(this.picture, !pic);
    hide(this.empty, !!pic);
    if (!this.asked && hass.entities?.[this.entity]?.platform === 'roborock') { this.asked = true; void this.loadRooms(); }
    this.drawRooms();
  }

  /** Asks Roborock once for the rooms of the current map. */
  private async loadRooms() {
    try {
      const answer = await this.hass?.callWS?.({ type: 'call_service', domain: 'roborock', service: 'get_maps', target: { entity_id: this.entity }, return_response: true });
      this.roomList = roborockRooms(answer?.response, this.entity);
    } catch { this.roomList = []; }
    this.drawRooms();
  }

  private drawRooms() {
    setChildren(this.rooms, JSON.stringify(this.roomList), () => this.roomList.map((r) => {
      const b = el('button', 'room', r.name);
      b.type = 'button';
      b.dataset.id = String(r.id);
      b.addEventListener('click', () => { if (this.selected.has(r.id)) this.selected.delete(r.id); else this.selected.add(r.id); this.drawRooms(); });
      return b;
    }));
    for (const b of this.rooms.children as HTMLCollectionOf<HTMLButtonElement>) {
      const on = this.selected.has(Number(b.dataset.id));
      flip(b, 'selected', on);
      if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
    }
    hide(this.rooms, !this.roomList.length);
    const n = this.selected.size;
    setText(this.clean, n ? `Clean ${n === 1 ? 'this room' : `${n} rooms`}` : 'Pick rooms to clean');
    hide(this.clean, !this.roomList.length);
    disable(this.clean, !n || this.busy);
  }

  /** Roborock cleans rooms by their segment ids. */
  private async cleanRooms() {
    if (!this.hass || !this.selected.size) return;
    this.busy = true;
    this.drawRooms();
    try {
      await this.hass.callService('vacuum', 'send_command', { entity_id: this.entity, command: 'app_segment_clean', params: [...this.selected] });
      this.selected.clear();
    } catch (err) {
      emitError(this.host, `The vacuum didn't respond: ${(err as Error)?.message || 'try again'}`);
    } finally {
      this.busy = false;
      this.drawRooms();
    }
  }
}

export class FlatwhiteVacuumPage extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private data?: Hass;
  private wrap = el('div', 'vacuums light');
  private panels = new Map<string, { node: HTMLElement; set: (hass: Hass, dark: boolean) => void }>();
  private built = false;

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.render(); }
  set hass(value: Hass) { this.data = value; this.render(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.render(); }
  getCardSize() { return 10; }
  setConfig(_config: unknown) {}

  private panel(id: string) {
    let p = this.panels.get(id);
    if (p) return p;
    if (this.data?.entities?.[id]?.platform === 'dreame_vacuum') {
      const card = new FlatwhiteVacuumCard();
      card.setConfig({ entity: id });
      const node = el('div', 'dreame');
      node.append(card);
      p = { node, set: (hass, dark) => { card.setAttribute('appearance', dark ? 'dark' : 'light'); card.hass = hass; } };
    } else {
      const panel = new RobotPanel(id, this);
      p = { node: panel.root, set: (hass, dark) => { panel.appearance = dark; panel.update(hass); } };
    }
    this.panels.set(id, p);
    return p;
  }

  private render() {
    if (!this.data) return;
    const dark = this.getAttribute('appearance') === 'dark';
    if (!this.built) {
      this.built = true;
      const style = el('style');
      style.textContent = css + glass;
      this.root.append(style, this.wrap);
    }
    flip(this.wrap, 'dark', dark);
    flip(this.wrap, 'light', !dark);
    const ids = vacuums(this.data);
    flip(this.wrap, 'single', ids.length === 1);
    setChildren(this.wrap, ids.join(), () => ids.length ? ids.map((id) => this.panel(id).node) : [el('p', 'note', 'Add a robot vacuum in Home Assistant to see it here.')]);
    for (const id of ids) this.panel(id).set(this.data, dark);
  }
}
