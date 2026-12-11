import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { tidyName, suction, battery, FlatwhiteRobotCard } = await import('../src/vacuum-compact');
customElements.define('test-robot-card', FlatwhiteRobotCard);

const e = (id: string, state: string, attributes: any = {}) => ({ entity_id: id, state, attributes });
/** An invented Xiaomi Home robot: start, stop, dock and find (12824), suction as a select, battery as sensors. */
function home(state = 'docked', charging = 'Charging', mode = 'Basic') {
  const list = [
    e('vacuum.robo', state, { friendly_name: 'Robbi Robbi', supported_features: 12824 }),
    e('select.robo_mode', mode, { options: ['Silent', 'Basic', 'Strong', 'Full Speed'] }),
    e('select.robo_language', 'English', { options: ['English', 'German'] }),
    e('sensor.robo_battery_level', '55', { device_class: 'battery' }),
    e('sensor.robo_charging_state', charging, { options: ['Charging', 'Not Charging'] }),
  ];
  const calls: any[] = [];
  return {
    calls,
    states: Object.fromEntries(list.map((x) => [x.entity_id, x])), connection: { connected: true }, locale: { language: 'de-DE' },
    callService: async (...a: any[]) => { calls.push(a); },
    entities: Object.fromEntries(list.map((x) => [x.entity_id, { device_id: 'r', platform: 'xiaomi_home' }])),
    devices: { r: { name: 'Robbi' } },
  } as any;
}
const card = (hass: any) => { const c = document.createElement('test-robot-card') as any; c.setConfig({ entity: 'vacuum.robo' }); c.hass = hass; document.body.append(c); return c; };
const q = (c: any, s: string) => c.shadowRoot.querySelector(s);

describe('compact vacuum', () => {
  test('a doubled name is said once', () => { expect(tidyName('Robbi Robbi')).toBe('Robbi'); expect(tidyName('Robot vacuum')).toBe('Robot vacuum'); });
  test('finds the suction select among the device selects', () => expect(suction(home(), 'vacuum.robo')).toMatchObject({ entity: 'select.robo_mode', current: 'Basic', viaSelect: true }));
  test('uses the fan speeds when the vacuum has them', () => {
    const h = home();
    h.states['vacuum.robo'].attributes = { supported_features: 12824 | 32, fan_speed_list: ['quiet', 'max'], fan_speed: 'max' };
    expect(suction(h, 'vacuum.robo')).toMatchObject({ entity: 'vacuum.robo', options: ['quiet', 'max'], viaSelect: false });
  });
  test('battery and charging from the device sensors', () => {
    expect(battery(home(), 'vacuum.robo')).toEqual({ level: 55, charging: true });
    expect(battery(home('cleaning', 'Not Charging'), 'vacuum.robo')).toEqual({ level: 55, charging: false });
  });
  test('docked: Start and a disabled Dock, battery shown', () => {
    const c = card(home());
    expect(q(c, 'h2').textContent).toBe('Robbi');
    expect(q(c, '.status').textContent).toBe('Charging');
    expect(q(c, '.battery').textContent).toBe('55% ⚡');
    expect(q(c, '.primary').textContent).toBe('Start');
    expect(q(c, '.secondary').disabled).toBe(true);
    expect([...c.shadowRoot.querySelectorAll('.level')].map((b: any) => b.textContent)).toEqual(['Silent', 'Basic', 'Strong', 'Max']);
    c.remove();
  });
  test('cleaning without pause: Stop calls vacuum.stop; a level sets the select', async () => {
    const h = home('cleaning', 'Not Charging');
    const c = card(h);
    expect(q(c, '.status').textContent).toBe('Cleaning');
    expect(q(c, '.detail').textContent).toBe('Suction Basic');
    expect(q(c, '.primary').textContent).toBe('Stop');
    q(c, '.primary').click();
    await new Promise((r) => setTimeout(r, 0));
    c.shadowRoot.querySelectorAll('.level')[2].click();
    await new Promise((r) => setTimeout(r, 0));
    expect(h.calls).toEqual([['vacuum', 'stop', { entity_id: 'vacuum.robo' }], ['select', 'select_option', { entity_id: 'select.robo_mode', option: 'Strong' }]]);
    c.remove();
  });
  test('an identical update touches nothing', () => {
    const c = card(home());
    const mo = new MutationObserver(() => {});
    mo.observe(c.shadowRoot, { subtree: true, childList: true, attributes: true, characterData: true });
    c.hass = home();
    expect(mo.takeRecords().length).toBe(0);
    c.remove();
  });
});
