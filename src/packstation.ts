import css from './packstation.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };
import { flip } from './appliances';
import { el, icon, moreInfo, setChildren, setText, type Hass } from './types';
import { ago } from './map-pages';

/*
 * Packstation page (fork addition): the free compartments of DHL Packstations, from the
 * "DHL Packstation Availability" integration (github.com/TylonHH/dhl-packstation-availability).
 * That integration asks DHL's station finder every 15 minutes and gives each station a device
 * with one sensor per compartment size (free_s, free_m, free_l, free_xl), the total and DHL's capacity.
 */
export const PACKSTATION_PLATFORM = 'dhl_packstation_availability';
export type Size = 's' | 'm' | 'l' | 'xl';
export const SIZES: Size[] = ['s', 'm', 'l', 'xl'];

export interface Packstation {
  device: string;
  name: string;
  number?: string;
  address: string;
  /** Free compartments per size; undefined when DHL sent no count. */
  free: Record<Size, number | undefined>;
  total?: number;
  capacity?: number;
  /** When DHL's numbers were taken. */
  updated?: string;
  /** The sensor that opens Home Assistant's details. */
  entity: string;
}

const count = (state: string | undefined) => {
  const n = Number(state);
  return state === undefined || state === '' || !Number.isFinite(n) ? undefined : n;
};

const cache = new WeakMap<object, Record<string, Record<string, string>>>();
/** The integration's sensors by device, then by kind (s, m, l, xl, total, capacity). */
function sensors(hass: Hass) {
  const reg = hass.entities || {};
  let found = cache.get(reg);
  if (!found) {
    found = {};
    for (const [id, r] of Object.entries<any>(reg)) {
      if (r?.platform !== PACKSTATION_PLATFORM || !id.startsWith('sensor.') || !r.device_id) continue;
      const kind = String(r.translation_key || '').replace(/^free_/, '');
      if (![...SIZES, 'total', 'capacity'].includes(kind)) continue;
      (found[r.device_id] ??= {})[kind] = id;
    }
    cache.set(reg, found);
  }
  return found;
}

/** The stations, in the order their numbers run. */
export function packstations(hass: Hass | undefined): Packstation[] {
  if (!hass) return [];
  const out: Packstation[] = [];
  for (const [device, ids] of Object.entries(sensors(hass))) {
    const d = hass.devices?.[device] ?? {};
    const any = ids.total ?? ids.s ?? ids.m ?? ids.l ?? ids.xl;
    if (!any) continue;
    const a = hass.states[any]?.attributes ?? {};
    // DHL's station id, e.g. "1-34246132": the last three digits are the number on the station.
    const key = (d.identifiers as [string, string][] | undefined)?.find(([domain]) => domain === PACKSTATION_PLATFORM)?.[1];
    const address = typeof a.address === 'string' ? a.address : '';
    // The device is called "DHL Packstation <place>", e.g. "DHL Packstation LIDL Markt". A station DHL gave no
    // place is called "DHL Packstation DHL Packstation"; it goes by its street instead, e.g. "Dorfplatz 2".
    const place = String(d.name_by_user || d.name || '').replace(/^DHL\s+/i, '').replace(/^(Packstation|DeinFach)\s+(?=\S)/i, '').trim();
    const name = (/^(DHL\s+)?(Packstation|DeinFach)?$/i.test(place) ? address.split(',')[0].trim() : place) || 'Packstation';
    const free = Object.fromEntries(SIZES.map((s) => [s, count(hass.states[ids[s]]?.state)])) as Record<Size, number | undefined>;
    out.push({
      device, name, entity: any, free,
      number: key && /^\d+-\d+$/.test(key) ? key.slice(-3) : undefined,
      address,
      total: count(hass.states[ids.total]?.state),
      capacity: count(hass.states[ids.capacity]?.state),
      updated: typeof a.source_timestamp === 'string' ? a.source_timestamp : undefined,
    });
  }
  return out.sort((x, y) => (x.number ?? '').localeCompare(y.number ?? '') || x.name.localeCompare(y.name));
}

export const hasPackstations = (hass: Hass | undefined) => !!hass && Object.keys(sensors(hass)).length > 0;

const LABELS: Record<Size, string> = { s: 'S', m: 'M', l: 'L', xl: 'XL' };

export class FlatwhitePackstationPage extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private data?: Hass;
  private card = el('div', 'stations light');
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
      this.root.append(style, this.card);
    }
    flip(this.card, 'dark', dark);
    flip(this.card, 'light', !dark);
    const all = packstations(this.data).map((p) => ({ ...p, updated: ago(p.updated) }));
    // The cards are built once per set of stations and then only their numbers change.
    setChildren(this.card, JSON.stringify(all.map((p) => p.device)), () => all.length ? all.map(() => this.station()) : [this.empty()]);
    all.forEach((p, i) => this.fill(this.card.children[i] as HTMLElement, p));
  }

  private empty() {
    const box = el('article', 'station empty');
    box.append(el('p', 'note', 'Add the “DHL Packstation Availability” integration in Home Assistant, one entry per station, to see free compartments here.'));
    return box;
  }

  private station() {
    const box = el('article', 'station');
    const head = el('button', 'head');
    head.type = 'button';
    head.addEventListener('click', () => { const e = box.dataset.entity; if (e) moreInfo(this, e); });
    const badge = el('span', 'badge');
    badge.append(icon('mdi:package-variant-closed'));
    const text = el('span', 'text');
    text.append(el('b', 'name'), el('small', 'address'));
    const total = el('span', 'total');
    total.append(el('b', 'total-n'), el('small', '', 'free'));
    head.append(badge, text, total);
    const lockers = el('div', 'lockers');
    for (const s of SIZES) {
      const cell = el('div', `locker size-${s}`);
      cell.append(el('span', 'count'), el('span', 'label', LABELS[s]));
      lockers.append(cell);
    }
    const foot = el('div', 'foot');
    const bar = el('span', 'bar');
    bar.append(el('span', 'fill'));
    foot.append(bar, el('small', 'when'));
    box.append(head, lockers, foot);
    return box;
  }

  private fill(box: HTMLElement | undefined, p: Packstation) {
    if (!box || box.classList.contains('empty')) return;
    if (box.dataset.entity !== p.entity) box.dataset.entity = p.entity;
    setText(box.querySelector('.name')!, p.name);
    setText(box.querySelector('.address')!, [p.number ? `Packstation ${p.number}` : '', p.address].filter(Boolean).join(' · '));
    setText(box.querySelector('.total-n')!, p.total === undefined ? '–' : String(p.total));
    for (const s of SIZES) {
      const cell = box.querySelector<HTMLElement>(`.size-${s}`)!;
      const n = p.free[s];
      setText(cell.querySelector('.count')!, n === undefined ? '–' : String(n));
      flip(cell, 'full', n === 0);
      flip(cell, 'unknown', n === undefined);
      const label = `${LABELS[s]}: ${n === undefined ? 'no data' : n === 0 ? 'no free compartment' : `${n} free`}`;
      if (cell.getAttribute('aria-label') !== label) { cell.setAttribute('aria-label', label); cell.setAttribute('role', 'img'); }
    }
    // How full the station is, from DHL's number of compartments.
    const used = p.capacity && p.total !== undefined ? Math.min(1, Math.max(0, 1 - p.total / p.capacity)) : undefined;
    const bar = box.querySelector<HTMLElement>('.bar')!;
    if (bar.hidden !== (used === undefined)) bar.hidden = used === undefined;
    const width = `${Math.round((used ?? 0) * 100)}%`;
    const fill = bar.firstElementChild as HTMLElement;
    if (fill.style.width !== width) fill.style.width = width;
    setText(box.querySelector('.when')!, [used === undefined ? '' : `${Math.round(used * 100)}% in use`, p.updated ? `DHL ${p.updated}` : 'No data from DHL'].filter(Boolean).join(' · '));
  }
}
