import css from './upcoming.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };
import { flip } from './appliances';
import { binLook, loadWaste, type WasteEvent } from './waste';
import { el, icon, setChildren, type Hass } from './types';

/*
 * Coming up (fork addition): a strip on the overview with what is next, for now the bin days from the waste
 * calendar (waste.ts). Later to-dos and appointments can join it. Fetched every half hour.
 */
export interface UpcomingItem { date: string; label: string; name: string; icon: string; tone: string; }

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The next `max` collections from today, each with "Today", "Tomorrow" or a short date. */
export function upcoming(events: WasteEvent[], now: Date, locale?: string, max = 6): UpcomingItem[] {
  const today = day(now);
  const tomorrow = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  return events
    .map((e) => ({ ...e, date: e.start.slice(0, 10) }))
    .filter((e) => e.date >= today && e.summary.trim())
    .sort((a, b) => a.date.localeCompare(b.date) || a.summary.localeCompare(b.summary))
    .slice(0, max)
    .map((e) => {
      const [y, m, d] = e.date.split('-').map(Number);
      const label = e.date === today ? 'Today' : e.date === tomorrow ? 'Tomorrow' : fmt.format(new Date(y, m - 1, d));
      return { date: e.date, label, name: e.summary.trim(), ...binLook(e.summary) };
    });
}

export class FlatwhiteUpcomingCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: { calendar?: string } = {};
  private data?: Hass;
  private events: WasteEvent[] = [];
  private loadedAt = 0;
  private card = el('article', 'weather upcoming light');
  private list = el('div', 'list');
  private timer?: ReturnType<typeof setInterval>;

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.update(); }
  setConfig(config: { calendar?: string }) { this.config = { ...config }; this.loadedAt = 0; this.update(); }
  set hass(value: Hass) { this.data = value; this.load(); this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.update(); this.timer = setInterval(() => this.update(), 60000); }
  disconnectedCallback() { clearInterval(this.timer); }

  private load() {
    const cal = this.config.calendar;
    if (!cal || !this.data || Date.now() - this.loadedAt < 30 * 60000) return;
    this.loadedAt = Date.now();
    loadWaste(this.data, cal, new Date(), 21).then((e) => { this.events = e; this.update(); }).catch(() => { this.loadedAt = Date.now() - 25 * 60000; });
  }

  private update() {
    if (!this.data) return;
    if (!this.root.childElementCount) {
      const style = el('style');
      style.textContent = css + glass;
      const head = el('header');
      head.append(icon('mdi:calendar-clock-outline'), el('h2', '', 'Coming up'));
      this.card.append(head, this.list);
      this.root.append(style, this.card);
    }
    this.load();
    const dark = this.getAttribute('appearance') === 'dark';
    flip(this.card, 'dark', dark);
    flip(this.card, 'light', !dark);
    const items = upcoming(this.events, new Date(), this.data.locale?.language);
    setChildren(this.list, JSON.stringify(items), () => items.length ? items.map((i) => {
      const cell = el('div', `item tone-${i.tone}${i.label === 'Today' || i.label === 'Tomorrow' ? ' soon' : ''}`);
      const badge = el('span', 'badge');
      badge.append(icon(i.icon));
      const text = el('span', 'text');
      text.append(el('span', 'when', i.label), el('span', 'what', i.name));
      cell.append(badge, text);
      return cell;
    }) : [el('span', 'empty', 'Nothing in the next three weeks')]);
  }
}
