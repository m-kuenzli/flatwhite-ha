import { el } from './types';

/*
 * The weather card's living background (fork addition): sun, moon and stars, drifting clouds, rain,
 * snow, fog, wind or lightning, following the weather entity. Everything is CSS (weather-sky.css), and
 * each effect is one or two layers moved as a whole, not a hundred drops, so a wall tablet stays cool.
 */
export type SkyEffect = 'sun' | 'moon' | 'stars' | 'clouds' | 'overcast' | 'rain' | 'heavy' | 'snow' | 'fog' | 'wind' | 'bolt';
export interface Sky { tone: 'day' | 'night' | 'grey' | 'greynight'; effects: SkyEffect[]; }

/** What to draw for a Home Assistant weather condition. */
export function skyFor(condition: string | undefined, night: boolean): Sky {
  const grey = night ? 'greynight' as const : 'grey' as const;
  const clear = night ? 'night' as const : 'day' as const;
  const orb: SkyEffect[] = night ? ['stars', 'moon'] : ['sun'];
  switch (condition) {
    case 'sunny': return { tone: clear, effects: orb };
    case 'clear-night': return { tone: 'night', effects: ['stars', 'moon'] };
    case 'partlycloudy': return { tone: clear, effects: [...orb, 'clouds'] };
    case 'cloudy': return { tone: grey, effects: ['overcast'] };
    case 'fog': return { tone: grey, effects: ['fog'] };
    case 'rainy': return { tone: grey, effects: ['overcast', 'rain'] };
    case 'pouring': return { tone: grey, effects: ['overcast', 'rain', 'heavy'] };
    case 'hail': case 'snowy-rainy': return { tone: grey, effects: ['overcast', 'rain', 'snow'] };
    case 'snowy': return { tone: grey, effects: ['overcast', 'snow'] };
    case 'lightning': return { tone: grey, effects: ['overcast', 'bolt'] };
    case 'lightning-rainy': return { tone: grey, effects: ['overcast', 'rain', 'heavy', 'bolt'] };
    case 'windy': return { tone: clear, effects: [...orb, 'wind'] };
    case 'windy-variant': return { tone: grey, effects: ['overcast', 'wind'] };
    default: return { tone: grey, effects: [] };
  }
}

/** Shows `sky` in `layer`; nothing is touched while it stays the same, so the motion never restarts. */
export function drawSky(layer: HTMLElement, sky: Sky) {
  const key = `${sky.tone}|${sky.effects.join()}`;
  if (layer.dataset.sky === key) return;
  layer.dataset.sky = key;
  layer.dataset.tone = sky.tone;
  layer.replaceChildren(...sky.effects.map((e) => { const d = el('div', `fx fx-${e}`); d.append(el('i'), el('i')); return d; }));
}
