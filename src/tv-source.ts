import { deviceEntities } from './appliances';
import { el, icon, setAttr, setChildren, type Hass } from './types';

/*
 * What's on the TV (fork addition): finds the running app or input and draws its mark on the TV's screen.
 *
 * Home Assistant's `samsungtv` integration never reports it, so for those TVs it is read from the
 * SmartThings integration (same TV, other door), or from any sensor set as `tv_source`.
 * No logo files are shipped: marks are Home Assistant's own icons, or the name in the service's colours.
 */
export interface TvSource { name: string; glyph?: string; color: string; background: string; }

const mark = (name: string, color: string, background: string, glyph?: string): TvSource => ({ name, color, background, glyph });
const LIVE = mark('Live TV', '#dfe9f7', '#1c2a3d', 'mdi:television-classic');

/** By name, or by the app id Samsung TVs report instead of a name. */
const KNOWN: [RegExp, TvSource][] = [
  [/netflix|^3201907018807$|^11101200001$/i, mark('Netflix', '#e50914', '#080808', 'mdi:netflix')],
  [/youtube|^111299001912$/i, mark('YouTube', '#ff0033', '#fafafa', 'mdi:youtube')],
  [/prime ?video|primevideo|amazon|^prime$|^3201910019365$|^3201512006785$/i, mark('Prime Video', '#ffffff', '#0f79af')],
  [/disney|^3201901017640$/i, mark('Disney+', '#ffffff', '#0b2a6f')],
  [/apple\W?tv|^3201807016597$/i, mark('Apple TV', '#ffffff', '#101012', 'mdi:apple')],
  [/spotify|^3201606009684$/i, mark('Spotify', '#1ed760', '#121212', 'mdi:spotify')],
  [/\bplex\b|^3201512006963$/i, mark('Plex', '#e5a00d', '#1f2326', 'mdi:plex')],
  [/twitch|^3202203026841$/i, mark('Twitch', '#ffffff', '#9146ff', 'mdi:twitch')],
  [/dazn|^3201806016390$/i, mark('DAZN', '#f8fc00', '#0c161c')],
  [/^rtl ?\+$|rtlplus|tvnow/i, mark('RTL+', '#ffffff', '#2a1259')],
  [/joyn/i, mark('Joyn', '#ffffff', '#5a2bd6')],
  [/^wow$|^sky\b/i, mark('WOW', '#ffffff', '#3c0f6b')],
  [/ard ?mediathek/i, mark('ARD', '#ffffff', '#002e6b')],
  [/zdf ?mediathek|^zdf$/i, mark('ZDF', '#fa7d19', '#fff7ef')],
];
const EMPTY = new Set(['', 'unknown', 'unavailable', 'none', 'null']);

/** The mark for an app name, app id or input name; undefined when it says nothing a person could read. */
export function sourceFor(value: unknown): TvSource | undefined {
  const text = String(value ?? '').trim();
  if (EMPTY.has(text.toLowerCase())) return undefined;
  const hdmi = /^hdmi\W?(\d*)/i.exec(text);
  if (hdmi) return mark(hdmi[1] ? `HDMI ${hdmi[1]}` : 'HDMI', '#dfe9f7', '#232d3b', 'mdi:hdmi-port');
  if (/^(tv|dtv|atv|live ?tv|digital\W?tv)$/i.test(text)) return LIVE;
  const known = KNOWN.find(([re]) => re.test(text));
  if (known) return known[1];
  // An app id we don't know ("3201…", "org.tizen.browser") is noise to a reader: better nothing than that.
  if (/^\d+$/.test(text) || /^\S+\.\S+$/.test(text)) return undefined;
  return mark(text, '#f3f6fc', '#26313f');
}

interface SmartThings { player?: string; channel?: string; }
const cache = new WeakMap<object, SmartThings | null>();

/** The one SmartThings TV in this home. With two, guessing which is which could show the wrong app, so neither is used. */
function smartThings(hass: Hass): SmartThings | undefined {
  const reg = hass.entities;
  if (!reg) return undefined;
  let found = cache.get(reg);
  if (found === undefined) {
    const devices = new Set<string>();
    for (const [id, r] of Object.entries<any>(reg)) {
      if (r?.platform !== 'smartthings' || !r.device_id) continue;
      if (r.translation_key === 'tv_channel_name' || (id.startsWith('media_player.') && hass.states[id]?.attributes.device_class === 'tv')) devices.add(r.device_id);
    }
    found = null;
    if (devices.size === 1) {
      const device = [...devices][0];
      const ids = Object.keys(reg).filter((id) => reg[id]?.device_id === device && reg[id].platform === 'smartthings');
      found = { player: ids.find((id) => id.startsWith('media_player.')), channel: deviceEntities(hass, ids[0])['sensor.tv_channel_name'] };
      cache.set(reg, found);
    } else if (devices.size) cache.set(reg, null);
  }
  return found ?? undefined;
}

/** What the TV is showing, or undefined when it's off or nobody knows. `sensor` is the user's own `tv_source`. */
export function tvSource(hass: Hass | undefined, entity: string, sensor?: string): TvSource | undefined {
  const tv = hass?.states[entity];
  if (!hass || !tv || ['off', 'unavailable', 'unknown', 'standby'].includes(tv.state)) return undefined;
  if (sensor) return sourceFor(hass.states[sensor]?.state);
  const platform = hass.entities?.[entity]?.platform;
  if (platform === 'samsungtv' || platform === 'smartthings') {
    const st = smartThings(hass);
    if (st) {
      const input = sourceFor(st.player ? hass.states[st.player]?.attributes.source : undefined);
      // SmartThings keeps naming the last app or channel after a switch to HDMI, so HDMI wins.
      if (input && input !== LIVE) return input;
      const channel = st.channel ? hass.states[st.channel]?.state : undefined;
      if (channel && !EMPTY.has(channel.trim().toLowerCase())) return sourceFor(channel);
      if (input) return input;
    }
  }
  return sourceFor(tv.attributes.app_name) ?? sourceFor(tv.attributes.app_id) ?? sourceFor(tv.attributes.source);
}

/** Draws the mark into the layer on the TV's screen; an unchanged source touches nothing. */
export function drawSource(layer: HTMLElement, source: TvSource | undefined) {
  if (layer.hidden !== !source) layer.hidden = !source;
  if (!source) return;
  setAttr(layer, 'aria-label', source.name);
  setChildren(layer, source.name, () => {
    layer.style.background = source.background;
    layer.style.color = source.color;
    return source.glyph ? [icon(source.glyph)] : [el('span', '', source.name)];
  });
}
