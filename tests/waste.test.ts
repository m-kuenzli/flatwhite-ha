import { describe, expect, test } from 'bun:test';
import { binLook, loadWaste, wasteHints } from '../src/waste';

// Invented collection days.
const events = [
  { summary: 'Gelbe Tonne', start: '2026-03-03' },
  { summary: 'Biotonne', start: '2026-03-05' },
  { summary: 'Papier', start: '2026-03-05' },
];
const at = (d: string, h: number) => new Date(`${d}T${String(h).padStart(2, '0')}:30:00`);

describe('waste', () => {
  test('the evening before, from 15 o\'clock', () => {
    expect(wasteHints(events, at('2026-03-02', 14))).toEqual([]);
    expect(wasteHints(events, at('2026-03-02', 15)).map((h) => [h.title, h.icon])).toEqual([['Tomorrow: Gelbe Tonne', 'mdi:recycle']]);
  });
  test('on the day until 10 o\'clock, two bins in one hint', () => {
    expect(wasteHints(events, at('2026-03-05', 7)).map((h) => [h.title, h.tone])).toEqual([['Today: Biotonne, Papier', 'green']]);
    expect(wasteHints(events, at('2026-03-05', 10))).toEqual([]);
  });
  test('own hours', () => expect(wasteHints(events, at('2026-03-02', 18), 19)).toEqual([]));
  test('bins by name', () => {
    expect(binLook('Restabfallbehälter').icon).toBe('mdi:trash-can-outline');
    expect(binLook('Altpapier').tone).toBe('blue');
  });
  test('reads the calendar through get_events', async () => {
    let sent: any;
    const hass = { callWS: async (m: any) => { sent = m; return { response: { 'calendar.bins': { events: [{ summary: 'Biotonne', start: '2026-03-05', end: '2026-03-06' }] } } }; } } as any;
    expect(await loadWaste(hass, 'calendar.bins', at('2026-03-04', 12))).toEqual([{ summary: 'Biotonne', start: '2026-03-05' }]);
    expect(sent).toMatchObject({ domain: 'calendar', service: 'get_events', target: { entity_id: 'calendar.bins' }, return_response: true });
  });
});
