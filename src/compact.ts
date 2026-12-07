import { icon, el } from './types';

/*
 * Compact tiles (fork addition): on the overview the appliance, TV and Listening cards are half as tall.
 * A compact card shows its picture, state and main buttons; "More" unfolds the rest. The card gets
 * the `compact` attribute from home.ts; compact.css does the layout, so the cards' own code stays as it is.
 */
export function moreButton(card: HTMLElement) {
  const b = el('button', 'more');
  b.type = 'button';
  b.append(icon('mdi:chevron-down'));
  const show = (open: boolean) => {
    card.classList.toggle('open', open);
    b.setAttribute('aria-expanded', String(open));
    b.setAttribute('aria-label', open ? 'Show less' : 'Show more');
    b.title = open ? 'Show less' : 'Show more';
  };
  b.addEventListener('click', () => show(!card.classList.contains('open')));
  show(false);
  return b;
}
