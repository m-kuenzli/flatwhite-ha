import css from './map-pages.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };
import { deviceClasses, flip } from './appliances';
import { FlatwhitePackstationPage, hasPackstations } from './packstation';
import { FlatwhiteVacuumPage, vacuums } from './vacuum-page';
import { FlatwhiteCoversPage, shutters } from './covers';
import { el, icon, loadPrefs, moreInfo, savePrefs, setChildren, type Entity, type Hass } from './types';

/*
 * Full pages with a map (fork addition), in the room bar after Overview:
 *  - Fuel: the petrol stations of Home Assistant's Tankerkönig integration, cheapest first;
 *  - People: where the people in Home Assistant are, from whatever tracks them (the companion app, iCloud…);
 *  - Packstation: free compartments at DHL Packstations (packstation.ts; no map, the integration gives no position);
 *  - Vacuum: every robot vacuum, with its map and rooms where it has them (vacuum-page.ts);
 *  - Shutters: every roller shutter and awning by floor, with up and down for a whole floor (covers.ts).
 * Fuel appears once there are stations; People when the YAML asks for it. The map is Home Assistant's own map card.
 */
export type PageKey = 'fuel' | 'people' | 'packstation' | 'vacuum' | 'covers';
export interface Page { id: string; key: PageKey; name: string; icon: string; }
const PAGES: Page[] = [
  { id: 'page:fuel', key: 'fuel', name: 'Fuel', icon: 'mdi:gas-station-outline' },
  { id: 'page:people', key: 'people', name: 'People', icon: 'mdi:map-marker-account-outline' },
  { id: 'page:packstation', key: 'packstation', name: 'Packstation', icon: 'mdi:package-variant-closed' },
  { id: 'page:vacuum', key: 'vacuum', name: 'Vacuum', icon: 'mdi:robot-vacuum' },
  { id: 'page:covers', key: 'covers', name: 'Shutters', icon: 'mdi:window-shutter' },
];

/* ---------- Fuel ---------- */
export type Fuel = 'e10' | 'e5' | 'diesel';
const FUELS: [Fuel, string][] = [['e10', 'E10'], ['e5', 'E5'], ['diesel', 'Diesel']];
export interface Station { entity: string; name: string; address: string; price?: number; open: boolean; km?: number; lat?: number; lon?: number; }

const fuelCache = new WeakMap<object, { prices: string[]; status: Record<string, string> }>();
/** The Tankerkönig price sensors, and each station's open/closed sensor by device. */
function fuelEntities(hass: Hass) {
  const reg = hass.entities || {};
  let found = fuelCache.get(reg);
  if (!found) {
    found = { prices: [], status: {} };
    for (const [id, r] of Object.entries<any>(reg)) {
      if (r?.platform !== 'tankerkoenig') continue;
      if (id.startsWith('sensor.')) found.prices.push(id);
      else if (id.startsWith('binary_sensor.') && r.device_id) found.status[r.device_id] = id;
    }
    fuelCache.set(reg, found);
  }
  return found;
}

/** Kilometres as the crow flies. */
export function distance(aLat: number, aLon: number, bLat: number, bLon: number) {
  const rad = Math.PI / 180;
  const h = Math.sin((bLat - aLat) * rad / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin((bLon - aLon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const coordinate = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
/** Stations send names in capitals as often as not. */
const tidy = (s: unknown) => String(s ?? '').trim().toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/** The stations selling `fuel`: open ones first, cheapest first. */
export function fuelStations(hass: Hass | undefined, fuel: Fuel): Station[] {
  if (!hass) return [];
  const { prices, status } = fuelEntities(hass);
  const home = hass.states['zone.home']?.attributes ?? {};
  const hLat = coordinate(home.latitude), hLon = coordinate(home.longitude);
  const out: Station[] = [];
  for (const entity of prices) {
    const e = hass.states[entity];
    const r = hass.entities![entity];
    if (!e || (e.attributes.fuel_type ?? r.translation_key) !== fuel) continue;
    const a = e.attributes, lat = coordinate(a.latitude), lon = coordinate(a.longitude);
    const price = Number(e.state);
    const state = hass.states[status[r.device_id]]?.state;
    out.push({
      entity, lat, lon,
      name: String(a.brand || '').trim() || tidy(a.station_name) || String(a.friendly_name || entity),
      address: [[tidy(a.street), a.house_number].filter(Boolean).join(' '), tidy(a.city)].filter(Boolean).join(', '),
      price: e.state !== '' && Number.isFinite(price) && price > 0 ? price : undefined,
      open: state === undefined || state === 'on',
      km: hLat !== undefined && hLon !== undefined && lat !== undefined && lon !== undefined ? distance(hLat, hLon, lat, lon) : undefined,
    });
  }
  return out.sort((x, y) => Number(y.open && !!y.price) - Number(x.open && !!x.price) || (x.price ?? 99) - (y.price ?? 99) || (x.km ?? 99) - (y.km ?? 99));
}

/* ---------- People ---------- */
export interface Person { entity: string; name: string; picture?: string; place: string; since?: string; located: boolean; battery?: number; lat?: number; lon?: number; }

export function people(hass: Hass | undefined): Person[] {
  if (!hass) return [];
  return Object.values(hass.states).filter((e) => e.entity_id.startsWith('person.')).map((e: Entity) => {
    const a = e.attributes, source = typeof a.source === 'string' ? a.source : undefined;
    const lat = coordinate(a.latitude), lon = coordinate(a.longitude);
    const located = lat !== undefined && lon !== undefined;
    const sensor = deviceClasses(hass, source)['sensor.battery'];
    const battery = sensor ? Number(hass.states[sensor]?.state) : NaN;
    return {
      entity: e.entity_id, name: String(a.friendly_name || e.entity_id.slice(7)), picture: a.entity_picture, located, lat, lon,
      place: e.state === 'home' ? 'At home' : e.state === 'not_home' ? 'Away' : e.state === 'unknown' || e.state === 'unavailable' ? 'Location unknown' : e.state,
      // When the phone last reported in, which is what tells a fresh position from an old one.
      since: (source ? hass.states[source] as any : undefined)?.last_updated ?? (e as any).last_updated ?? e.last_changed,
      battery: Number.isFinite(battery) ? battery : undefined,
    };
  }).sort((x, y) => x.name.localeCompare(y.name));
}

/** "now", "12 min ago", "3 h ago", "2 d ago". */
export function ago(iso: string | undefined, now = Date.now()) {
  const min = Math.floor((now - Date.parse(iso ?? '')) / 60000);
  if (!Number.isFinite(min)) return '';
  return min < 2 ? 'now' : min < 60 ? `${min} min ago` : min < 1440 ? `${Math.floor(min / 60)} h ago` : `${Math.floor(min / 1440)} d ago`;
}

/** The pages to offer. `wanted` is the YAML's `pages:`; without it, Fuel and Packstation once there are stations, Vacuum once there is a vacuum. People only on request (`pages: [fuel, people]`), as it shows where someone is. */
export function mapPages(hass: Hass | undefined, wanted?: false | PageKey[]): Page[] {
  if (!hass || wanted === false) return [];
  if (wanted) return PAGES.filter((p) => wanted.includes(p.key));
  return PAGES.filter((p) => (p.key === 'fuel' && fuelEntities(hass).prices.length > 0) || (p.key === 'packstation' && hasPackstations(hass)) || (p.key === 'vacuum' && vacuums(hass).length > 0) || (p.key === 'covers' && shutters(hass).length > 0));
}

/* ---------- The page ---------- */
abstract class MapPage extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  protected data?: Hass;
  protected card = el('article', 'map-card light');
  protected list = el('div', 'list');
  protected tools = el('div', 'tools');
  private mapBox = el('div', 'map');
  private map?: any;
  private mapKey = '';
  private built = false;

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.render(); }
  set hass(value: Hass) { this.data = value; this.render(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.render(); }
  getCardSize() { return 10; }
  setConfig(_config: unknown) {}

  private render() {
    if (!this.data) return;
    const dark = this.getAttribute('appearance') === 'dark';
    if (!this.built) {
      this.built = true;
      const style = el('style');
      style.textContent = css + glass;
      const side = el('div', 'side');
      side.append(this.tools, this.list);
      this.card.append(this.mapBox, side);
      this.root.append(style, this.card);
    }
    flip(this.card, 'dark', dark);
    flip(this.card, 'light', !dark);
    this.update(this.data);
    void this.showMap(this.entities(this.data), dark);
  }
  protected abstract update(hass: Hass): void;
  /** The map's entities, as the map card's config takes them. */
  protected abstract entities(hass: Hass): Record<string, unknown>[];

  private async showMap(entities: Record<string, unknown>[], dark: boolean) {
    const key = JSON.stringify([entities, dark]);
    if (key !== this.mapKey) {
      this.mapKey = key;
      this.mapBox.hidden = !entities.length;
      this.map = undefined;
      if (!entities.length) return;
      try {
        const helpers = await (window as any).loadCardHelpers();
        if (key !== this.mapKey) return; // changed again meanwhile
        const map = helpers.createCardElement({ type: 'map', entities, theme_mode: dark ? 'dark' : 'light', auto_fit: true, cluster: false, default_zoom: 14 });
        map.layout = 'grid'; // fill the box instead of a fixed shape
        map.hass = this.data;
        this.map = map;
        this.mapBox.replaceChildren(map);
      } catch { this.mapBox.replaceChildren(el('p', 'note', 'The map could not be loaded.')); }
      return;
    }
    if (this.map) this.map.hass = this.data;
  }
  protected row(target: string, lat?: number, lon?: number) {
    const row = el('div', 'row');
    const open = el('button', 'open');
    open.type = 'button';
    open.addEventListener('click', () => moreInfo(this, target));
    row.append(open);
    if (lat !== undefined && lon !== undefined) {
      const go = el('a', 'go');
      go.href = `https://maps.apple.com/?daddr=${lat},${lon}`;
      go.target = '_blank';
      go.rel = 'noopener noreferrer';
      go.title = 'Directions in Apple Maps';
      go.setAttribute('aria-label', go.title);
      go.append(icon('mdi:directions'));
      row.append(go);
    }
    return { row, open };
  }
}

export class FlatwhiteFuelPage extends MapPage {
  connectedCallback() { this.classList.add('fuel'); super.connectedCallback(); }
  private prefs = loadPrefs('flatwhite-fuel');
  private get fuel(): Fuel { return FUELS.some(([f]) => f === this.prefs.fuel) ? this.prefs.fuel as Fuel : 'e10'; }

  protected update(hass: Hass) {
    const stations = fuelStations(hass, this.fuel);
    const known = FUELS.filter(([f]) => fuelStations(hass, f).length);
    setChildren(this.tools, JSON.stringify([this.fuel, known]), () => known.map(([f, label]) => {
      const b = el('button', f === this.fuel ? 'chip selected' : 'chip', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(f === this.fuel));
      b.addEventListener('click', () => { this.prefs.fuel = f; savePrefs('flatwhite-fuel', this.prefs); this.hass = this.data!; });
      return b;
    }));
    const language = hass.locale?.language;
    setChildren(this.list, JSON.stringify([stations, language]), () => stations.length ? stations.map((s, i) => {
      const { row, open } = this.row(s.entity, s.lat, s.lon);
      row.classList.toggle('closed', !s.open);
      row.classList.toggle('best', i === 0 && s.open && s.price !== undefined);
      const text = el('span', 'text');
      text.append(el('b', '', s.name), el('small', '', [s.open ? '' : 'Closed', s.km === undefined ? '' : `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(s.km)} km`, s.address].filter(Boolean).join(' · ')));
      const price = el('span', 'price');
      if (s.price === undefined) price.textContent = '—';
      else {
        // As on the sign at the station: the last digit small and raised.
        const digits = new Intl.NumberFormat(language, { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(s.price);
        price.append(digits.slice(0, -1), el('sup', '', digits.slice(-1)), ' €');
      }
      open.append(text, price);
      return row;
    }) : [el('p', 'note', 'Add the Tankerkönig integration in Home Assistant to see petrol stations here.')]);
  }
  protected entities(hass: Hass) {
    // The map's marker is a small square: "1,819 €" doesn't fit, "1,819" does (the marker takes a given name as it is).
    const price = new Intl.NumberFormat(hass.locale?.language, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    return fuelStations(hass, this.fuel).filter((s) => s.lat !== undefined).sort((a, b) => a.entity.localeCompare(b.entity))
      .map((s) => ({ entity: s.entity, name: s.price === undefined ? '–' : price.format(s.price) }));
  }
}

export class FlatwhitePeoplePage extends MapPage {
  protected update(hass: Hass) {
    const all = people(hass).map((p) => ({ ...p, since: ago(p.since) }));
    setChildren(this.list, JSON.stringify(all), () => all.length ? all.map((p) => {
      const { row, open } = this.row(p.entity, p.lat, p.lon);
      const face = el('span', 'face');
      if (p.picture) { const img = el('img'); img.src = p.picture; img.alt = ''; face.append(img); } else face.textContent = p.name.slice(0, 1).toUpperCase();
      const text = el('span', 'text');
      text.append(el('b', '', p.name), el('small', '', [p.place, p.since, p.battery === undefined ? '' : `${Math.round(p.battery)}%`].filter(Boolean).join(' · ')));
      open.append(face, text);
      return row;
    }) : [el('p', 'note', 'Add people in Home Assistant, each with a phone, to see them here.')]);
  }
  protected entities(hass: Hass) {
    const ids = people(hass).filter((p) => p.located).map((p) => p.entity);
    return ids.map((entity) => ({ entity }));
  }
}

export function pageCard(key: PageKey): HTMLElement & { hass: Hass } {
  return key === 'fuel' ? new FlatwhiteFuelPage() : key === 'packstation' ? new FlatwhitePackstationPage() : key === 'vacuum' ? new FlatwhiteVacuumPage() : key === 'covers' ? new FlatwhiteCoversPage() : new FlatwhitePeoplePage();
}
