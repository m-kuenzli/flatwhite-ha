import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { vacuums, mapEntity, roborockRooms, FlatwhiteVacuumPage } = await import('../src/vacuum-page');
const { roomMenu } = await import('../src/room-menu');
const { mapPages } = await import('../src/map-pages');
customElements.define('test-vacuum-page', FlatwhiteVacuumPage);
// The page builds the compact tile with `new`, which needs it registered, as index.ts does.
const { FlatwhiteRobotCard } = await import('../src/vacuum-compact');
if (!customElements.get('flatwhite-robot-card')) customElements.define('flatwhite-robot-card', FlatwhiteRobotCard);

const e = (id: string, state: string, attributes: any = {}) => ({ entity_id: id, state, attributes });
function home() {
  const list = [
    e('vacuum.robo', 'docked', { supported_features: 12824 }),
    e('image.robo_map_ground', '2026-12-11', { entity_picture: '/api/image_proxy/image.robo_map_ground?token=x' }),
    e('vacuum.hidden', 'docked'),
  ];
  const calls: any[] = [];
  return {
    calls,
    states: Object.fromEntries(list.map((x) => [x.entity_id, x])), connection: { connected: true },
    callService: async (...a: any[]) => { calls.push(a); },
    callWS: async () => ({ response: { 'vacuum.robo': { maps: [{ name: 'Ground', rooms: { 17: 'Wohnzimmer', 16: 'Küche' } }] } } }),
    entities: { 'vacuum.robo': { device_id: 'r', platform: 'roborock' }, 'image.robo_map_ground': { device_id: 'r' }, 'vacuum.hidden': { hidden: true } },
    devices: { r: { name: 'Robbi' } },
  } as any;
}

describe('vacuum page', () => {
  test('lists the visible vacuums and appears in the bar', () => {
    expect(vacuums(home())).toEqual(['vacuum.robo']);
    expect(mapPages(home()).map((p) => p.key)).toEqual(['vacuum']);
  });
  test('finds the map picture on the device', () => expect(mapEntity(home(), 'vacuum.robo')).toBe('image.robo_map_ground'));
  test('reads Roborock rooms', () => {
    expect(roborockRooms({ 'vacuum.robo': { maps: [{ rooms: { 17: 'Wohnzimmer', 16: 'Küche' } }] } }, 'vacuum.robo')).toEqual([{ id: 16, name: 'Küche' }, { id: 17, name: 'Wohnzimmer' }]);
    expect(roborockRooms(undefined, 'vacuum.robo')).toEqual([]);
  });
  test('shows the map, lets rooms be picked and cleans them', async () => {
    const h = home();
    const page = document.createElement('test-vacuum-page') as any;
    document.body.append(page);
    page.hass = h;
    await new Promise((r) => setTimeout(r, 0));
    const root = page.shadowRoot;
    expect(root.querySelector('.map-picture').getAttribute('src')).toContain('image.robo_map_ground');
    const rooms = [...root.querySelectorAll('.room')] as HTMLButtonElement[];
    expect(rooms.map((b) => b.textContent)).toEqual(['Küche', 'Wohnzimmer']);
    expect(root.querySelector('.clean-rooms').disabled).toBe(true);
    rooms[1].click();
    expect(root.querySelector('.clean-rooms').textContent).toBe('Clean this room');
    root.querySelector('.clean-rooms').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(h.calls).toEqual([['vacuum', 'send_command', { entity_id: 'vacuum.robo', command: 'app_segment_clean', params: [17] }]]);
    page.remove();
  });
});

describe('rooms menu', () => {
  const rooms = [{ id: 'a', name: 'Küche' }, { id: 'b', name: 'Bad' }];
  test('outside a room it says Rooms and adds up the lights', () => {
    const m = roomMenu(rooms, 'home', () => {});
    m.update({ a: 2, b: 1 });
    expect(m.button.querySelector('.nav-name')!.textContent).toBe('Rooms');
    expect(m.button.querySelector('.room-count')!.textContent).toBe('3');
    expect(m.button.classList.contains('active')).toBe(false);
    expect([...m.menu.querySelectorAll('.rooms-item')].map((i) => i.textContent)).toEqual(['Küche2', 'Bad1']);
  });
  test('in a room it names the room; picking one closes the list and goes there', () => {
    let went = '';
    const m = roomMenu(rooms, 'b', (id) => { went = id; });
    document.body.append(m.button, m.menu);
    expect(m.button.querySelector('.nav-name')!.textContent).toBe('Bad');
    expect(m.button.classList.contains('active')).toBe(true);
    m.button.click();
    expect(m.menu.hidden).toBe(false);
    expect(m.button.getAttribute('aria-expanded')).toBe('true');
    (m.menu.querySelector('.rooms-item') as HTMLButtonElement).click();
    expect(went).toBe('a');
    expect(m.menu.hidden).toBe(true);
    m.button.remove(); m.menu.remove();
  });
});
