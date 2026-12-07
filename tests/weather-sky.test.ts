import { afterAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
afterAll(() => GlobalRegistrator.unregister());
const { skyFor, drawSky } = await import('../src/weather-sky');
const { illustration } = await import('../src/illustrations');
const { moreButton } = await import('../src/compact');

describe('weather sky', () => {
  test('the sun by day, moon and stars by night', () => {
    expect(skyFor('sunny', false)).toEqual({ tone: 'day', effects: ['sun'] });
    expect(skyFor('partlycloudy', true)).toEqual({ tone: 'night', effects: ['stars', 'moon', 'clouds'] });
  });
  test('rain falls from a grey sky; an unknown condition shows no effect', () => {
    expect(skyFor('rainy', false)).toEqual({ tone: 'grey', effects: ['overcast', 'rain'] });
    expect(skyFor('unavailable', false).effects).toEqual([]);
    expect(skyFor(undefined, true).effects).toEqual([]);
  });
  test('the same sky again keeps its nodes, so the motion does not restart', () => {
    const layer = document.createElement('div');
    drawSky(layer, skyFor('rainy', false));
    const first = layer.firstChild;
    drawSky(layer, skyFor('rainy', false));
    expect(layer.firstChild).toBe(first);
    drawSky(layer, skyFor('sunny', false));
    expect(layer.querySelector('.fx-rain')).toBeNull();
  });
});

test('every appliance has a drawing', () => {
  for (const n of ['espresso', 'washer', 'dishwasher'] as const) expect(illustration(n).querySelector('svg')).not.toBeNull();
});

test('More unfolds a compact tile and folds it again', () => {
  const card = document.createElement('article');
  const b = moreButton(card);
  b.click();
  expect(card.classList.contains('open')).toBe(true);
  expect(b.getAttribute('aria-expanded')).toBe('true');
  b.click();
  expect(card.classList.contains('open')).toBe(false);
});
