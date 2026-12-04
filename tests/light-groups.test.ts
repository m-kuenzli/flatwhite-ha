import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

// A minimal DOM for the tile test; src modules are imported after it exists.
GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { groupState, groupTile, isDimmable, lightGroups, sceneList } = await import('../src/light-groups');
type Entity = { entity_id: string; state: string; attributes: Record<string, any> };

const rooms = [{ id: 'living', name: 'Living room', icon: 'mdi:sofa' }, { id: 'hall', name: 'Hall', icon: 'mdi:door' }, { id: 'empty', name: 'Empty', icon: 'mdi:x' }];
const lights = [{ entity: 'light.sofa', room: 'living' }, { entity: 'light.tv', room: 'living' }, { entity: 'switch.hall', room: 'hall' }];
const scenes = [{ entity: 'scene.living_relax', name: 'Relax', room: 'living' }];

describe('lightGroups', () => {
  test('nothing extra by default: the original overview stays as it was', () => {
    expect(lightGroups({ rooms, lights, scenes })).toEqual([]);
  });
  test('rooms mode: one group per room with lights, in room order, with its scenes', () => {
    const g = lightGroups({ rooms, lights, scenes, lights_overview: 'rooms' });
    expect(g.map(x => x.key)).toEqual(['room:living', 'room:hall']);
    expect(g[0].entities).toEqual(['light.sofa', 'light.tv']);
    expect(g[0].scenes.map(s => s.entity)).toEqual(['scene.living_relax']);
    expect(g[0].room).toBe('living');
    expect(g[1].scenes).toEqual([]);
  });
  test('YAML groups come after the rooms, and show in tiles mode too', () => {
    const light_groups = [{ name: 'Dining table', entities: ['light.a', 'light.b'], scenes: ['scene.dinner', { entity: 'scene.bright', name: 'Bright' }] }];
    const name = (id: string) => (id === 'scene.dinner' ? 'Dinner' : id);
    expect(lightGroups({ light_groups }, name)).toEqual([{ key: 'group:0', name: 'Dining table', icon: 'mdi:lightbulb-group-outline', entities: ['light.a', 'light.b'], scenes: [{ entity: 'scene.dinner', name: 'Dinner' }, { entity: 'scene.bright', name: 'Bright' }] }]);
    expect(lightGroups({ rooms, lights, light_groups, lights_overview: 'rooms' }).map(x => x.key)).toEqual(['room:living', 'room:hall', 'group:0']);
  });
  test('a YAML group without a name or lights is skipped instead of breaking the card', () => {
    expect(lightGroups({ light_groups: [{ name: '', entities: ['light.a'] }, { name: 'X', entities: [] }, { name: 'Y' } as any] })).toEqual([]);
  });
  test('only scene.* entities count as scenes', () => {
    expect(sceneList(['scene.a', 'light.b', { entity: 'script.c' }], id => id)).toEqual([{ entity: 'scene.a', name: 'scene.a' }]);
  });
});

describe('groupState', () => {
  const states: Record<string, Entity> = {
    'light.a': { entity_id: 'light.a', state: 'on', attributes: { supported_color_modes: ['brightness'], brightness: 255 } },
    'light.b': { entity_id: 'light.b', state: 'on', attributes: { supported_color_modes: ['color_temp'], brightness: 51 } },
    'light.c': { entity_id: 'light.c', state: 'off', attributes: { supported_color_modes: ['onoff'] } },
    'switch.d': { entity_id: 'switch.d', state: 'on', attributes: {} },
    'light.gone': { entity_id: 'light.gone', state: 'unavailable', attributes: {} },
  };
  const get = (id: string) => states[id] as any;
  test('counts lights on and averages the brightness of the lit, dimmable ones', () => {
    expect(groupState(['light.a', 'light.b', 'light.c', 'switch.d', 'light.gone', 'light.missing'], get)).toEqual({ total: 6, available: 4, on: 3, dimmable: 2, brightness: 60 });
  });
  test('switches and on/off-only lights are not dimmable', () => {
    expect(isDimmable('switch.d', get('switch.d'))).toBe(false);
    expect(isDimmable('light.c', get('light.c'))).toBe(false);
    expect(isDimmable('light.b', get('light.b'))).toBe(true);
  });
});

describe('groupTile', () => {
  const states: Record<string, Entity> = {
    'light.a': { entity_id: 'light.a', state: 'on', attributes: { supported_color_modes: ['brightness'], brightness: 128 } },
    'light.b': { entity_id: 'light.b', state: 'off', attributes: { supported_color_modes: ['brightness'] } },
  };
  const calls: string[] = [];
  const host = {
    entity: (id: string) => states[id] as any, online: () => true,
    toggle: (ids: string[]) => calls.push('toggle ' + ids.join(',')),
    dim: (key: string, ids: string[], pct: number, final: boolean) => calls.push(`dim ${key} ${pct} ${final}`),
    scene: (id: string) => calls.push('scene ' + id), open: (room: string) => calls.push('open ' + room),
  };
  const group = { key: 'room:living', name: 'Living room', icon: 'mdi:sofa', entities: ['light.a', 'light.b'], scenes: [{ entity: 'scene.relax', name: 'Relax' }], room: 'living' };

  test('shows how many lamps are on, and wires the buttons to the host', () => {
    const t = groupTile(group, host);
    t.render();
    expect(t.element.classList.contains('on')).toBe(true);
    expect(t.element.querySelector('.device-state')!.textContent).toBe('1 of 2 on');
    (t.element.querySelector('.power-toggle') as HTMLButtonElement).click();
    (t.element.querySelector('.scene-chip') as HTMLButtonElement).click();
    (t.element.querySelector('.device-name') as HTMLButtonElement).click();
    expect(calls).toEqual(['toggle light.a,light.b', 'scene scene.relax', 'open living']);
  });
  test('a render with nothing changed touches no node', () => {
    const t = groupTile(group, host);
    t.render();
    const mo = new MutationObserver(() => {});
    mo.observe(t.element, { childList: true, subtree: true, characterData: true });
    t.render();
    expect(mo.takeRecords().length).toBe(0);
    mo.disconnect();
  });
});
