/*
 * Waste collection (fork addition): a hint at the top the evening before a bin goes out, and on the morning itself.
 * The dates come from a Home Assistant calendar (`waste: {calendar: calendar.abfall}`), e.g. a Local Calendar
 * with the council's .ics imported, or any calendar from the Waste Collection Schedule integration.
 */
import type { Hass } from './types';

export interface WasteConfig { calendar: string; evening?: number; morning?: number; }
export interface WasteEvent { summary: string; start: string; }
export interface WasteHint { key: string; title: string; detail: string; icon: string; tone: string; }

/** The look of a bin, from words in its name (German and English). */
export function binLook(name: string): { icon: string; tone: string } {
  const n = name.toLowerCase();
  if (/gelb|yellow|wertstoff|verpackung|plastic|recycl/.test(n)) return { icon: 'mdi:recycle', tone: 'amber' };
  if (/bio|organic|kompost|garden|grün/.test(n)) return { icon: 'mdi:leaf', tone: 'green' };
  if (/papier|paper|pappe|blau/.test(n)) return { icon: 'mdi:newspaper-variant-outline', tone: 'blue' };
  if (/glas|glass/.test(n)) return { icon: 'mdi:bottle-wine-outline', tone: 'teal' };
  return { icon: 'mdi:trash-can-outline', tone: 'crema' };
}

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * What to say now: from `evening` o'clock (15) the day before, "Tomorrow: …"; on the day until `morning` (10), "Today: …".
 * Several bins on one day share one hint.
 */
export function wasteHints(events: WasteEvent[], now: Date, evening = 15, morning = 10): WasteHint[] {
  const today = day(now);
  const tomorrow = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const when = now.getHours() >= evening ? tomorrow : now.getHours() < morning ? today : undefined;
  if (!when) return [];
  const bins = [...new Set(events.filter((e) => e.start.slice(0, 10) === when).map((e) => e.summary.trim()).filter(Boolean))];
  if (!bins.length) return [];
  const look = binLook(bins[0]);
  return [{ key: `waste-${when}`, title: `${when === today ? 'Today' : 'Tomorrow'}: ${bins.join(', ')}`, detail: when === today ? 'Bins out by now' : 'Put the bins out tonight', ...look }];
}

/** The collections in the next `days` days from the calendar. */
export async function loadWaste(hass: Hass, calendar: string, now = new Date(), days = 3): Promise<WasteEvent[]> {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + days);
  const r: any = await (hass as any).callWS({
    type: 'call_service', domain: 'calendar', service: 'get_events', target: { entity_id: calendar },
    service_data: { start_date_time: start.toISOString(), end_date_time: end.toISOString() }, return_response: true,
  });
  const events = r?.response?.[calendar]?.events;
  return Array.isArray(events) ? events.map((e: any) => ({ summary: String(e.summary || ''), start: String(e.start || '') })) : [];
}
