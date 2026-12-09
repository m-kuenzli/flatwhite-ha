import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { fitRows } = await import('../src/fit');
const { ago, distance, fuelStations, mapPages, people, FlatwhiteFuelPage } = await import('../src/map-pages');
customElements.define('test-fuel-page', FlatwhiteFuelPage);

const e = (id: string, state: string, attributes: any = {}) => ({ entity_id: id, state, attributes });
function home() {
  const list = [
    e('zone.home', '0', { latitude: 50, longitude: 9 }),
    e('sensor.a_e10', '1.749', { fuel_type: 'e10', brand: 'A', street: 'HAUPTSTRASSE', house_number: 3, city: 'BAD STADT', latitude: 50.01, longitude: 9 }),
    e('sensor.b_e10', '1.689', { fuel_type: 'e10', brand: 'B', latitude: 50, longitude: 9.1 }),
    e('sensor.c_e10', '1.599', { fuel_type: 'e10', brand: 'Closed' }),
    e('sensor.d_e10', 'unknown', { fuel_type: 'e10', brand: 'No price' }),
    e('sensor.a_diesel', '1.6', { fuel_type: 'diesel', brand: 'A' }),
    e('binary_sensor.c', 'off'),
    e('person.alex', 'home', { friendly_name: 'Alex', latitude: 50, longitude: 9, source: 'device_tracker.phone' }),
    e('person.kim', 'unknown', { friendly_name: 'Kim' }),
    e('device_tracker.phone', 'home'),
    e('sensor.phone_battery', '81', { device_class: 'battery' }),
  ];
  const tk = (d: string) => ({ platform: 'tankerkoenig', device_id: d });
  return {
    states: Object.fromEntries(list.map((x) => [x.entity_id, x])), locale: { language: 'de-DE' }, connection: { connected: true }, callService: async () => {},
    entities: { 'sensor.a_e10': tk('a'), 'sensor.b_e10': tk('b'), 'sensor.c_e10': tk('c'), 'sensor.d_e10': tk('d'), 'sensor.a_diesel': tk('a'), 'binary_sensor.c': tk('c'), 'device_tracker.phone': { device_id: 'p' }, 'sensor.phone_battery': { device_id: 'p' } },
  } as any;
}

describe('one page', () => {
  test('weather and lights share the height of five tiles', () => expect(fitRows([7, 3, 10], 5)).toEqual({ rows: 20, left: [7, 3, 10], right: 4 }));
  test('the left column always fills every row', () => {
    for (let l = 1; l <= 5; l++) for (let r = 0; r <= 8; r++) {
      const p = fitRows(Array(l).fill(2), r);
      expect(p.left.reduce((a, b) => a + b, 0)).toBe(p.rows);
      expect(Math.min(...p.left)).toBeGreaterThan(0);
      expect(p.right * r).toBe(r ? p.rows : 0);
    }
  });
});

describe('fuel', () => {
  test('open and cheapest first, closed or priceless last', () => expect(fuelStations(home(), 'e10').map((s) => s.name)).toEqual(['B', 'A', 'Closed', 'No price']));
  test('address and distance are readable', () => {
    const a = fuelStations(home(), 'e10')[1];
    expect(a.address).toBe('Hauptstrasse 3, Bad Stadt');
    expect(a.km).toBeCloseTo(1.1, 1);
    expect(distance(50, 9, 50, 9)).toBe(0);
  });
  test('the page lists them, and an identical update touches nothing', () => {
    const page = document.createElement('test-fuel-page') as InstanceType<typeof FlatwhiteFuelPage>;
    page.hass = home();
    const root = page.shadowRoot!;
    expect(root.querySelector('.row.best .price')!.textContent).toBe('1,689 €');
    const mo = new MutationObserver(() => {});
    mo.observe(root.querySelector('.side')!, { childList: true, subtree: true, attributes: true, characterData: true });
    page.hass = home();
    expect(mo.takeRecords().length).toBe(0);
  });
  test('the map shows each price without the euro sign, so it fits the marker', () => {
    const page = document.createElement('test-fuel-page') as any;
    expect(page.entities(home())).toEqual([{ entity: 'sensor.a_e10', name: '1,749' }, { entity: 'sensor.b_e10', name: '1,689' }]);
  });
});

describe('people', () => {
  test('place and battery; no location is said, not guessed', () => {
    const [alex, kim] = people(home());
    expect(alex).toMatchObject({ name: 'Alex', place: 'At home', battery: 81, located: true });
    expect(kim).toMatchObject({ place: 'Location unknown', located: false });
  });
  test('how old a position is', () => {
    const now = Date.parse('2026-12-08T12:00:00Z');
    expect(ago('2026-12-08T11:59:30Z', now)).toBe('now');
    expect(ago('2026-12-08T11:15:00Z', now)).toBe('45 min ago');
    expect(ago('2026-12-06T11:00:00Z', now)).toBe('2 d ago');
    expect(ago(undefined, now)).toBe('');
  });
  test('pages appear when there is something to show, or as the YAML says', () => {
    expect(mapPages(home()).map((p) => p.key)).toEqual(['fuel']);
    expect(mapPages(home(), ['fuel', 'people']).map((p) => p.key)).toEqual(['fuel', 'people']);
    expect(mapPages({ ...home(), states: {}, entities: {} })).toEqual([]);
    expect(mapPages(home(), ['people']).map((p) => p.key)).toEqual(['people']);
    expect(mapPages(home(), false)).toEqual([]);
  });
});
