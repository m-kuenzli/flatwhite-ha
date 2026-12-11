import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

// A minimal DOM for the card tests; src modules are imported after it exists.
GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { deviceEntities, homeConnectEntities, duration } = await import('../src/appliances');
const { washerState, optionName, FlatwhiteWasherCard } = await import('../src/washer');
const { espressoState, FlatwhiteEspressoCard } = await import('../src/espresso');
customElements.define('test-washer-card', FlatwhiteWasherCard);
customElements.define('test-espresso-card', FlatwhiteEspressoCard);
/** A second update with nothing changed must touch no node (the cards' stable-rendering rule). */
function quiet(card: HTMLElement & { hass: any }) {
  const mo = new MutationObserver(() => {});
  mo.observe(card.shadowRoot!, { childList: true, subtree: true, characterData: true, attributes: true });
  card.hass = home;
  const n = mo.takeRecords().length;
  mo.disconnect();
  return n;
}
const { discover } = await import('../src/discover');

// A German Home Assistant: entity ids are in German, translation keys stay English.
const reg = (platform: string, device: string, translation_key?: string) => ({ platform, device_id: device, translation_key });
function hass(states: Record<string, [string, Record<string, any>?]>, entities: Record<string, any>, devices: Record<string, any> = {}, areas: Record<string, any> = {}) {
  return {
    states: Object.fromEntries(Object.entries(states).map(([id, [state, attributes]]) => [id, { entity_id: id, state, attributes: attributes || {}, last_changed: new Date(Date.now() - 10 * 60000).toISOString() }])),
    entities, devices, areas, connection: { connected: true }, callService: async () => {},
  } as any;
}
const home = hass({
  'sensor.kuche_geschirrspuler_betriebszustand': ['run'],
  'sensor.kuche_geschirrspuler_programm_fortschritt': ['40'],
  'switch.kuche_geschirrspuler_intensivzone': ['off'],
  'sensor.waschkuche_waschmaschine_gorenje_geratestatus': ['running'],
  'sensor.waschkuche_waschmaschine_gorenje_programmdauer_gesamt': ['200'],
  'sensor.waschkuche_waschmaschine_gorenje_programmdauer_verbleibend': ['50'],
  'select.waschkuche_waschmaschine_gorenje_programm': ['eco_40_60', { options: ['eco_40_60', 'speed_14'] }],
  'button.waschkuche_waschmaschine_gorenje_start': ['unknown'],
  'button.waschkuche_waschmaschine_gorenje_pause': ['unknown'],
  'switch.kuche_kaffeemaschine': ['on'],
  'sensor.kuche_kaffeemaschine_leistung': ['1180', { device_class: 'power' }],
}, {
  'sensor.kuche_geschirrspuler_betriebszustand': reg('home_connect', 'dish', 'operation_state'),
  'sensor.kuche_geschirrspuler_programm_fortschritt': reg('home_connect', 'dish', 'program_progress'),
  'switch.kuche_geschirrspuler_intensivzone': reg('home_connect', 'dish', 'intensiv_zone'),
  'sensor.waschkuche_waschmaschine_gorenje_geratestatus': reg('connectlife', 'wash', 'status'),
  'sensor.waschkuche_waschmaschine_gorenje_programmdauer_gesamt': reg('connectlife', 'wash', 'selected_program_duration_in_minutes'),
  'sensor.waschkuche_waschmaschine_gorenje_programmdauer_verbleibend': reg('connectlife', 'wash', 'selected_program_remaining_time_in_minutes'),
  'select.waschkuche_waschmaschine_gorenje_programm': reg('connectlife', 'wash', 'selected_program_id_status'),
  'button.waschkuche_waschmaschine_gorenje_start': reg('connectlife', 'wash', 'start'),
  'button.waschkuche_waschmaschine_gorenje_pause': reg('connectlife', 'wash', 'pause'),
  'switch.kuche_kaffeemaschine': reg('shelly', 'plug'),
  'sensor.kuche_kaffeemaschine_leistung': reg('shelly', 'plug'),
}, {
  dish: { name: 'Geschirrspüler', area_id: 'kuche' }, wash: { name: 'Waschmaschine Gorenje', hw_version: '027-washing-machine-wm26-g400', area_id: 'waschkuche' },
  plug: { name: 'Kaffeemaschine', area_id: 'kuche' },
}, { kuche: { name: 'Küche' }, waschkuche: { name: 'Waschküche' } });

describe('finding appliance entities by translation key', () => {
  test('a device\'s entities are keyed domain.translation_key, whatever language the ids are in', () => {
    const keys = deviceEntities(home, 'sensor.waschkuche_waschmaschine_gorenje_geratestatus');
    expect(keys['sensor.status']).toBe('sensor.waschkuche_waschmaschine_gorenje_geratestatus');
    expect(keys['button.start']).toBe('button.waschkuche_waschmaschine_gorenje_start');
  });
  test('Home Connect keys come out as the dishwasher card names them', () => {
    const keys = homeConnectEntities(home, 'sensor.kuche_geschirrspuler_betriebszustand');
    expect(keys['sensor.operation_state']).toBe('sensor.kuche_geschirrspuler_betriebszustand');
    expect(keys['switch.intensive_zone']).toBe('switch.kuche_geschirrspuler_intensivzone');
  });
  test('discovery finds the German dishwasher, the washer and the espresso plug, each in its room', () => {
    const d = discover(home);
    expect(d.dishwasher).toBe('sensor.kuche_geschirrspuler_betriebszustand');
    expect(d.washer).toBe('sensor.waschkuche_waschmaschine_gorenje_geratestatus');
    expect(d.espresso).toEqual({ entity: 'switch.kuche_kaffeemaschine' });
    expect(d.placement).toMatchObject({ dishwasher: 'kuche', washer: 'waschkuche', espresso: 'kuche' });
  });
});

describe('weather discovery', () => {
  test('a weather entity with a forecast wins over a station without one', () => {
    const states: any = {
      'weather.station': { entity_id: 'weather.station', state: 'rainy', attributes: {} },
      'weather.met': { entity_id: 'weather.met', state: 'rainy', attributes: { supported_features: 3 } },
    };
    expect(discover({ states, entities: {}, devices: {}, areas: {} } as any).weather).toBe('weather.met');
  });
});

describe('washer', () => {
  const at = (states: Record<string, string>) => (key: string) => (key in states ? { entity_id: key, state: states[key], attributes: {} } : undefined);
  test('running: progress from total and remaining minutes, and when it finishes', () => {
    const s = washerState(at({ 'sensor.status': 'running', 'sensor.selected_program_duration_in_minutes': '200', 'sensor.selected_program_remaining_time_in_minutes': '50' }), 0);
    expect(s).toMatchObject({ status: 'running', label: 'Washing', running: true, progress: 75 });
    expect(s.finish?.getTime()).toBe(50 * 60000);
  });
  test('a delay counting down reads as a delayed start, not standby', () => {
    expect(washerState(at({ 'sensor.status': 'standby', 'sensor.delay_start_remaining_time_in_minutes': '90' })).status).toBe('delayed');
  });
  test('missing machine reads as unavailable', () => {
    expect(washerState(at({})).label).toBe('Unavailable');
  });
  test('program, spin and temperature options read as words', () => {
    expect(optionName('eco_40_60')).toBe('Eco 40-60');
    expect(optionName('1400_rpm')).toBe('1400 rpm');
    expect(optionName('0_rpm')).toBe('No spin');
    expect(optionName('40_c')).toBe('40°');
    expect(optionName('baby_care')).toBe('Baby care');
  });
  test('the card shows time left and offers Pause while washing', () => {
    const card = document.createElement('test-washer-card') as InstanceType<typeof FlatwhiteWasherCard>;
    card.setConfig({ entity: 'sensor.waschkuche_waschmaschine_gorenje_geratestatus', name: 'Washer' });
    card.hass = home;
    const root = card.shadowRoot!;
    expect(root.querySelector('.status')!.textContent).toBe('Washing · Eco 40-60');
    expect(root.querySelector('.detail')!.textContent).toStartWith('50 min left');
    expect(root.querySelector('.primary')!.textContent).toBe('Pause');
    expect(root.querySelector('.ring-percent')!.textContent).toBe('75%');
    expect(quiet(card)).toBe(0);
  });
});

describe('espresso on a plug', () => {
  const now = Date.parse('2026-12-04T08:00:00Z');
  const ago = (min: number) => new Date(now - min * 60000).toISOString();
  test('off, then warming up with a countdown, then ready', () => {
    expect(espressoState('off', ago(5), 0, 25, 300, now).phase).toBe('off');
    expect(espressoState('on', ago(10), 1200, 25, 300, now)).toMatchObject({ phase: 'warming', readyIn: 15, progress: 40, heating: true });
    expect(espressoState('on', ago(40), 5, 25, 300, now)).toMatchObject({ phase: 'ready', heating: false });
  });
  test('the card shows the warm-up and the live power, and re-renders quietly', () => {
    const card = document.createElement('test-espresso-card') as InstanceType<typeof FlatwhiteEspressoCard>;
    card.setConfig({ entity: 'switch.kuche_kaffeemaschine', name: 'Rocket' });
    card.hass = home;
    const root = card.shadowRoot!;
    expect(root.querySelector('.status')!.textContent).toBe('Warming up');
    expect(root.querySelector('.chip')!.textContent).toBe('1180 W');
    expect(root.querySelector('.primary')!.textContent).toBe('Turn off');
    expect(quiet(card)).toBe(0);
  });
  test('an unreachable plug is unavailable', () => {
    expect(espressoState('unavailable', undefined, NaN).phase).toBe('unavailable');
  });
  test('durations read like a clock', () => {
    expect(duration(35)).toBe('35 min');
    expect(duration(72)).toBe('1h 12m');
  });
});
