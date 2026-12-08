import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { FlatwhiteHeatingCard, heatingRooms, nextTarget } = await import('../src/heating');
customElements.define('test-heating-card', FlatwhiteHeatingCard);

const calls: any[] = [];
const climate = (id: string, state: string, attributes: any) => ({ entity_id: id, state, attributes: { min_temp: 5, max_temp: 30, ...attributes } });
const home = () => ({
  states: {
    'climate.a': climate('climate.a', 'auto', { current_temperature: 18, temperature: 20.5, group_member_unreachable: true }),
    'climate.b': climate('climate.b', 'auto', { current_temperature: 21.6, temperature: 22, current_humidity: 41, model_type: 'HmIP-Heating-Group' }),
    'climate.lost': climate('climate.lost', 'auto', {}),
    'sensor.cellar': { entity_id: 'sensor.cellar', state: '14.2', attributes: {} },
  },
  entities: { 'climate.a': { area_id: 'bath' }, 'climate.b': { device_id: 'd' } },
  devices: { d: { area_id: 'living', name: 'Living and dining' } },
  areas: { bath: { area_id: 'bath', name: 'Bath', temperature_entity_id: 'sensor.cellar' }, living: { area_id: 'living', name: 'Living room' }, cellar: { area_id: 'cellar', name: 'Cellar', temperature_entity_id: 'sensor.cellar' } },
  locale: { language: 'de-DE' }, connection: { connected: true }, callService: async (...a: any[]) => { calls.push(a); },
}) as any;

describe('heating', () => {
  test('thermostats by area, a Homematic group by its own name, and areas with only a sensor', () => {
    expect(heatingRooms(home()).map((r) => [r.name, r.current])).toEqual([['Bath', 18], ['Cellar', 14.2], ['Living and dining', 21.6]]);
    expect(heatingRooms(home(), ['climate.b'], undefined).length).toBe(2);
    expect(heatingRooms(home(), [], 'living').map((r) => r.entity)).toEqual(['climate.b']);
  });
  test('warming only when it is clearly below the target', () => expect(heatingRooms(home()).map((r) => r.warming)).toEqual([true, false, false]));
  test('steps stay within the thermostat', () => {
    const r = { min: 5, max: 23.5, step: .5 };
    expect(nextTarget(r, 22, 1)).toBe(22.5);
    expect(nextTarget(r, 23.5, 1)).toBe(23.5);
    expect(nextTarget(r, 5, -1)).toBe(5);
  });
  test('the card shows them, quietly, and sends several taps as one command', async () => {
    const card = document.createElement('test-heating-card') as InstanceType<typeof FlatwhiteHeatingCard>;
    card.setConfig({});
    card.hass = home();
    const root = card.shadowRoot!;
    expect([...root.querySelectorAll('.now')].map((n) => n.textContent)).toEqual(['18,0°', '14,2°', '21,6°']);
    expect(root.querySelector('.detail')!.textContent).toBe('Check');
    const mo = new MutationObserver(() => {});
    mo.observe(root, { childList: true, subtree: true, attributes: true, characterData: true });
    card.hass = home();
    expect(mo.takeRecords().length).toBe(0);
    const plus = root.querySelectorAll<HTMLButtonElement>('.step')[1];
    plus.click();
    plus.click();
    expect(root.querySelector('.target')!.textContent).toBe('21,5°');
    await new Promise((r) => setTimeout(r, 1000));
    expect(calls).toEqual([['climate', 'set_temperature', { entity_id: 'climate.a', temperature: 21.5 }]]);
  });
});
