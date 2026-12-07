import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { sourceFor, tvSource } = await import('../src/tv-source');
const { FlatwhiteTvCard } = await import('../src/tv');
customElements.define('test-tv-card', FlatwhiteTvCard);

const TV = 'media_player.samsung';
function home(tv: string, opts: { source?: string; channel?: string; own?: Record<string, any>; second?: boolean } = {}) {
  const states: any = { [TV]: { entity_id: TV, state: tv, attributes: { device_class: 'tv', source_list: ['TV', 'HDMI'], ...opts.own } } };
  const entities: any = { [TV]: { platform: 'samsungtv', device_id: 'local' } };
  const add = (device: string) => {
    states[`media_player.${device}`] = { state: 'on', attributes: { device_class: 'tv', source: opts.source } };
    entities[`media_player.${device}`] = { platform: 'smartthings', device_id: device };
    states[`sensor.${device}_kanalname`] = { state: opts.channel ?? 'unknown', attributes: {} };
    entities[`sensor.${device}_kanalname`] = { platform: 'smartthings', device_id: device, translation_key: 'tv_channel_name' };
  };
  if (opts.source !== undefined || opts.channel !== undefined) add('st');
  if (opts.second) add('st2');
  return { states, entities, connection: { connected: true }, callService: async () => {} } as any;
}

describe('what is on the TV', () => {
  test('names and Samsung app ids', () => {
    for (const v of ['Netflix', 'org.tizen.netflix-app', '3201907018807']) expect(sourceFor(v)).toMatchObject({ name: 'Netflix', color: '#e50914' });
    expect(sourceFor('YouTube AdFree')?.name).toBe('YouTube');
    expect(sourceFor('hdmi2')?.name).toBe('HDMI 2');
    expect(sourceFor('digitalTv')?.name).toBe('Live TV');
    expect(sourceFor('Das Erste HD')?.name).toBe('Das Erste HD');
  });
  test('unreadable or missing values show nothing', () => {
    for (const v of [undefined, '', 'unknown', '99887766', 'org.tizen.browser']) expect(sourceFor(v)).toBeUndefined();
  });
  test('a Samsung TV alone reports nothing; SmartThings fills in', () => {
    expect(tvSource(home('on'), TV)).toBeUndefined();
    expect(tvSource(home('on', { source: 'digitaltv', channel: 'org.tizen.netflix-app' }), TV)?.name).toBe('Netflix');
    expect(tvSource(home('on', { source: 'digitaltv' }), TV)?.name).toBe('Live TV');
  });
  test('HDMI wins over the app SmartThings still remembers', () => {
    expect(tvSource(home('on', { source: 'hdmi1', channel: 'Netflix' }), TV)?.name).toBe('HDMI 1');
  });
  test('off shows nothing, and two SmartThings TVs are not guessed between', () => {
    expect(tvSource(home('off', { channel: 'Netflix' }), TV)).toBeUndefined();
    expect(tvSource(home('on', { channel: 'Netflix', second: true }), TV)).toBeUndefined();
  });
  test("the user's own sensor", () => {
    const h = home('on');
    h.states['sensor.app'] = { state: 'Disney+', attributes: {} };
    expect(tvSource(h, TV, 'sensor.app')?.name).toBe('Disney+');
  });
  test('the card draws it, quietly, and clears it when the TV goes off', () => {
    const card = document.createElement('test-tv-card') as InstanceType<typeof FlatwhiteTvCard>;
    card.setConfig({ entity: TV });
    card.hass = home('on', { channel: 'Netflix' });
    const now = card.shadowRoot!.querySelector<HTMLElement>('.now')!;
    expect(now.hidden).toBe(false);
    expect(now.querySelector('ha-icon')!.getAttribute('icon')).toBe('mdi:netflix');
    expect(card.shadowRoot!.querySelector('.status')!.textContent).toBe('On · Netflix');
    const mo = new MutationObserver(() => {});
    mo.observe(now, { childList: true, subtree: true, attributes: true });
    card.hass = home('on', { channel: 'Netflix' });
    expect(mo.takeRecords().length).toBe(0);
    card.hass = home('off', { channel: 'Netflix' });
    expect(now.hidden).toBe(true);
  });
});
