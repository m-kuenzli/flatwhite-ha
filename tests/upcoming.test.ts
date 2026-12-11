import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { upcoming } = await import('../src/upcoming');

// Invented collection days.
const events = [
  { summary: 'Biotonne', start: '2026-03-06' },
  { summary: 'Gelbe Tonne', start: '2026-03-04' },
  { summary: 'Altpapier', start: '2026-03-05' },
  { summary: 'Restmüll', start: '2026-03-02' },
];

describe('coming up', () => {
  test('from today on, soonest first, today and tomorrow by name', () => {
    const items = upcoming(events, new Date('2026-03-04T08:00:00'), 'en-GB');
    expect(items.map((i) => [i.label, i.name, i.tone])).toEqual([
      ['Today', 'Gelbe Tonne', 'amber'], ['Tomorrow', 'Altpapier', 'blue'], ['Fri 6 Mar', 'Biotonne', 'green'],
    ]);
  });
  test('at most `max`', () => expect(upcoming(events, new Date('2026-03-01T08:00:00'), 'en-GB', 2).length).toBe(2));
});
