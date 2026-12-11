import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { FlatwhiteCoversCard, shutters, shutterFloors, shutterName, shutterStatus } = await import('../src/covers');
const { mapPages } = await import('../src/map-pages');
customElements.define('test-covers-card', FlatwhiteCoversCard);

// Invented home: two floors, a radio shutter without position, a relay shutter with one, an awning, a car frunk.
const calls: any[] = [];
const cover = (id: string, state: string, attributes: any) => ({ entity_id: id, state, attributes: { device_class: 'shutter', supported_features: 11, ...attributes } });
const home = () => ({
  states: {
    'cover.kitchen': cover('cover.kitchen', 'open', { friendly_name: 'Kitchen shutter' }),
    'cover.bed': cover('cover.bed', 'closed', { friendly_name: 'Bedroom shutter' }),
    'cover.gym': cover('cover.gym', 'open', { friendly_name: 'Rollo_Gym_Plus2PM', supported_features: 15, current_position: 40 }),
    'cover.awning': cover('cover.awning', 'open', { friendly_name: 'Awning', device_class: 'awning' }),
    'cover.nowhere': cover('cover.nowhere', 'unavailable', { friendly_name: 'Lost shutter' }),
    'cover.frunk': cover('cover.frunk', 'closed', { friendly_name: 'Frunk', device_class: 'door' }),
  },
  entities: { 'cover.kitchen': { area_id: 'kitchen' }, 'cover.bed': { device_id: 'd' }, 'cover.gym': { area_id: 'gym' }, 'cover.awning': { area_id: 'kitchen' } },
  devices: { d: { area_id: 'bedroom' } },
  areas: { kitchen: { area_id: 'kitchen', name: 'Kitchen', floor_id: 'flat' }, bedroom: { area_id: 'bedroom', name: 'Bedroom', floor_id: 'flat' }, gym: { area_id: 'gym', name: 'Gym', floor_id: 'cellar' } },
  floors: { flat: { floor_id: 'flat', name: 'Flat', level: 1 }, cellar: { floor_id: 'cellar', name: 'Cellar', level: -1 } },
  connection: { connected: true }, callService: async (...a: any[]) => { calls.push(a); },
}) as any;

describe('shutters', () => {
  test('home shutters and awnings, not a car frunk; areas through the device too', () => {
    expect(shutters(home()).map((s) => [s.name, s.area, s.floor, s.open])).toEqual([
      ['Awning', 'kitchen', 'flat', true], ['Bedroom shutter', 'bedroom', 'flat', false], ['Kitchen shutter', 'kitchen', 'flat', true],
      ['Lost shutter', undefined, undefined, false], ['Rollo Gym', 'gym', 'cellar', true],
    ]);
    expect(shutters(home(), ['cover.awning'], 'kitchen').map((s) => s.entity)).toEqual(['cover.kitchen']);
  });
  test('the Shutters page appears once there are shutters', () => {
    expect(mapPages(home()).map((p) => p.key)).toEqual(['covers']);
  });
  test('names and floors', () => {
    expect(shutterName('Markise Plus2PM')).toBe('Markise');
    expect(shutterName('Rollo_Wohnzimmer_Plus2PM')).toBe('Rollo Wohnzimmer');
    expect(shutterFloors(home(), shutters(home())).map((f) => f.name)).toEqual(['Flat', 'Cellar']);
  });
  test('status in a word or a percentage', () => {
    const [awning, bed, , lost, gym] = shutters(home());
    expect([awning, bed, lost, gym].map(shutterStatus)).toEqual(['Open', 'Closed', 'Offline', '40%']);
    expect(shutterStatus({ ...bed, state: 'opening' })).toBe('Opening');
  });
  test('the overview tile: counts and up / down for all and per floor', async () => {
    const hass = home();
    const card = document.createElement('test-covers-card') as InstanceType<typeof FlatwhiteCoversCard>;
    card.setConfig({});
    card.hass = hass;
    document.body.append(card);
    const root = card.shadowRoot!;
    expect(root.querySelector('.count')!.textContent).toBe('3 open · 1 closed');
    expect([...root.querySelectorAll('.row .name')].map((n) => n.textContent)).toEqual(['All', 'Flat', 'Cellar']);
    calls.length = 0;
    (root.querySelector('[aria-label="Flat: close"]') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(calls[0]).toEqual(['cover', 'close_cover', { entity_id: ['cover.awning', 'cover.bed', 'cover.kitchen'] }]);
    card.remove();
  });
  test('floors: only those floors on the overview, under its own name, without All', () => {
    const card = document.createElement('test-covers-card') as InstanceType<typeof FlatwhiteCoversCard>;
    card.setConfig({ name: 'Rollos', floors: ['flat'] });
    card.hass = home();
    document.body.append(card);
    const root = card.shadowRoot!;
    expect(root.querySelector('h2')!.textContent).toBe('Rollos');
    expect([...root.querySelectorAll('.row .name')].map((n) => n.textContent)).toEqual(['Flat']);
    expect(root.querySelector('.count')!.textContent).toBe('2 open · 1 closed');
    card.remove();
  });
  test('one floor as cells, with up and down for all of them in the title row', async () => {
    const card = document.createElement('test-covers-card') as InstanceType<typeof FlatwhiteCoversCard>;
    card.setConfig({ floor: 'flat', name: 'Flat' });
    card.hass = home();
    document.body.append(card);
    const root = card.shadowRoot!;
    expect([...root.querySelectorAll('.shutter .name')].map((n) => n.textContent)).toEqual(['Awning', 'Bedroom shutter', 'Kitchen shutter']);
    calls.length = 0;
    (root.querySelector('[aria-label="All: close"]') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(calls[0]).toEqual(['cover', 'close_cover', { entity_id: ['cover.awning', 'cover.bed', 'cover.kitchen'] }]);
    card.setConfig({ floor: '' });
    expect([...root.querySelectorAll('.shutter .name')].map((n) => n.textContent)).toEqual(['Lost shutter']);
    card.remove();
  });
  test("a room's page: a cell per shutter, a slider where it has a position", async () => {
    const hass = home();
    const card = document.createElement('test-covers-card') as InstanceType<typeof FlatwhiteCoversCard>;
    card.setConfig({ area: 'gym' });
    card.hass = hass;
    document.body.append(card);
    const root = card.shadowRoot!;
    expect([...root.querySelectorAll('.shutter .name')].map((n) => n.textContent)).toEqual(['Rollo Gym']);
    const range = root.querySelector<HTMLInputElement>('.position')!;
    expect(range.value).toBe('40');
    calls.length = 0;
    range.value = '70';
    range.dispatchEvent(new Event('change'));
    (root.querySelector('[aria-label="Rollo Gym: stop"]') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(calls).toEqual([['cover', 'set_cover_position', { entity_id: ['cover.gym'], position: 70 }], ['cover', 'stop_cover', { entity_id: ['cover.gym'] }]]);
    card.remove();
  });
});
