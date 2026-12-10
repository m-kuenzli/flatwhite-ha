import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { packstations, hasPackstations, FlatwhitePackstationPage } = await import('../src/packstation');
const { mapPages } = await import('../src/map-pages');
customElements.define('test-packstation-page', FlatwhitePackstationPage);

const P = 'dhl_packstation_availability';
const e = (id: string, state: string, attributes: any = {}) => ({ entity_id: id, state, attributes });
/** Two invented stations: 101 with every count, 205 without XL. */
function home(s = '4') {
  const at = { address: 'Musterweg 1, 12345 Beispielstadt', source_timestamp: new Date(Date.now() - 5 * 60000).toISOString() };
  const list = [
    e('sensor.a_s', s, at), e('sensor.a_m', '0', at), e('sensor.a_l', '2', at), e('sensor.a_xl', '1', at), e('sensor.a_total', String(+s + 3), at), e('sensor.a_cap', '50'),
    e('sensor.b_s', '7'), e('sensor.b_m', '3'), e('sensor.b_l', '0'), e('sensor.b_xl', 'unavailable'), e('sensor.b_total', 'unavailable'),
    e('sensor.a_samples', '3'),
    e('sensor.c_s', '1', { address: 'Dorfstraße 2, 12345 Beispieldorf' }),
  ];
  const r = (device: string, translation_key: string) => ({ platform: P, device_id: device, translation_key });
  return {
    states: Object.fromEntries(list.map((x) => [x.entity_id, x])), locale: { language: 'de-DE' }, callService: async () => {},
    entities: {
      'sensor.a_s': r('a', 'free_s'), 'sensor.a_m': r('a', 'free_m'), 'sensor.a_l': r('a', 'free_l'), 'sensor.a_xl': r('a', 'free_xl'), 'sensor.a_total': r('a', 'free_total'), 'sensor.a_cap': r('a', 'capacity'),
      'sensor.a_samples': r('a', 'average_monday'), 'sensor.c_s': r('c', 'free_s'),
      'sensor.b_s': r('b', 'free_s'), 'sensor.b_m': r('b', 'free_m'), 'sensor.b_l': r('b', 'free_l'), 'sensor.b_xl': r('b', 'free_xl'), 'sensor.b_total': r('b', 'free_total'),
    },
    devices: {
      a: { name: 'DHL Packstation Supermarkt', identifiers: [[P, '1-12345101']] },
      b: { name: 'DHL Packstation Bahnhof', name_by_user: 'Am Bahnhof', identifiers: [[P, '1-12345205']] },
      c: { name: 'DHL Packstation DHL Packstation', identifiers: [[P, '1-12345300']] },
    },
  } as any;
}

describe('packstation', () => {
  test('reads each station from its sensors', () => {
    const [a, b, c] = packstations(home());
    expect(c).toMatchObject({ name: 'Dorfstraße 2', number: '300' }); // DHL gave it no place name
    expect(a).toMatchObject({ name: 'Supermarkt', number: '101', address: 'Musterweg 1, 12345 Beispielstadt', free: { s: 4, m: 0, l: 2, xl: 1 }, total: 7, capacity: 50 });
    expect(b).toMatchObject({ name: 'Am Bahnhof', number: '205', free: { s: 7, m: 3, l: 0, xl: undefined }, total: undefined });
  });
  test('the page appears only with stations', () => {
    expect(hasPackstations(home())).toBe(true);
    expect(mapPages(home()).map((p) => p.key)).toEqual(['packstation']);
    expect(mapPages({ states: {}, entities: {} } as any)).toEqual([]);
  });
  test('shows counts, full and missing sizes', () => {
    const page = document.createElement('test-packstation-page') as any;
    document.body.append(page);
    page.hass = home();
    const cards = page.shadowRoot.querySelectorAll('.station');
    expect(cards.length).toBe(3);
    const counts = (c: Element) => [...c.querySelectorAll('.count')].map((n) => n.textContent);
    expect(counts(cards[0])).toEqual(['4', '0', '2', '1']);
    expect(counts(cards[1])).toEqual(['7', '3', '0', '–']);
    expect(cards[0].querySelector('.size-m')!.classList.contains('full')).toBe(true);
    expect(cards[1].querySelector('.size-xl')!.classList.contains('unknown')).toBe(true);
    expect(cards[0].querySelector('.when')!.textContent).toBe('86% in use · DHL 5 min ago');
    expect(cards[1].querySelector('.bar')!.hasAttribute('hidden')).toBe(true);
    page.remove();
  });
  test('an identical update touches nothing, a new count only its number', () => {
    const page = document.createElement('test-packstation-page') as any;
    document.body.append(page);
    page.hass = home();
    const mo = new MutationObserver(() => {});
    mo.observe(page.shadowRoot, { subtree: true, childList: true, attributes: true, characterData: true });
    page.hass = home();
    expect(mo.takeRecords().length).toBe(0);
    const card = page.shadowRoot.querySelector('.station');
    page.hass = home('9');
    expect(mo.takeRecords().length).toBeGreaterThan(0);
    expect(page.shadowRoot.querySelector('.station')).toBe(card); // the same card, only its numbers changed
    expect(page.shadowRoot.querySelector('.count').textContent).toBe('9');
    page.remove();
  });
  test('without the integration it says how to add it', () => {
    const page = document.createElement('test-packstation-page') as any;
    page.hass = { states: {}, entities: {} };
    expect(page.shadowRoot.textContent).toContain('DHL Packstation Availability');
  });
});
