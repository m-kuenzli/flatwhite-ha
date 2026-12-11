import { el, icon, setText } from './types';
import { flip } from './appliances';

/*
 * Rooms menu (fork addition): the room bar keeps Overview and the pages (Fuel, Packstation, Vacuum…);
 * the rooms move into one "Rooms" button that opens a list to jump into any of them.
 * The button carries the lights that are on in all rooms; each room in the list its own.
 * `rooms_menu: false` in the YAML puts every room back into the bar.
 */
export interface MenuRoom { id: string; name: string; }

export interface RoomMenu {
  /** The button for the bar: a nav-item like the others, so the bar's pill can sit on it. */
  button: HTMLButtonElement;
  /** The list, to append next to the bar. */
  menu: HTMLElement;
  /** Lights on per room id. */
  update(counts: Record<string, number>): void;
  destroy(): void;
}

export function roomMenu(rooms: MenuRoom[], current: string, go: (id: string) => void): RoomMenu {
  const here = rooms.find((r) => r.id === current);
  const button = el('button', here ? 'nav-item rooms-button active' : 'nav-item rooms-button');
  button.type = 'button';
  button.setAttribute('aria-haspopup', 'menu');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-current', here ? 'page' : 'false');
  const total = el('span', 'room-count');
  total.setAttribute('aria-label', 'lights on');
  const chevron = el('span', 'rooms-chevron');
  chevron.append(icon('mdi:chevron-up'));
  // In a room, the button says which; elsewhere it says "Rooms".
  button.append(el('span', 'nav-name', here ? here.name : 'Rooms'), total, chevron);

  const menu = el('div', 'rooms-menu');
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Rooms');
  menu.hidden = true;
  const counts = new Map<string, HTMLElement>();
  for (const r of rooms) {
    const item = el('button', r.id === current ? 'rooms-item active' : 'rooms-item');
    item.type = 'button';
    item.setAttribute('role', 'menuitem');
    const count = el('span', 'room-count');
    count.setAttribute('aria-label', 'lights on');
    counts.set(r.id, count);
    item.append(el('span', 'rooms-item-name', r.name), count);
    item.addEventListener('click', () => { close(); go(r.id); });
    menu.append(item);
  }

  const items = () => [...menu.querySelectorAll<HTMLButtonElement>('.rooms-item')];
  /** The list opens above the button, kept on screen; it is fixed, so the bar's sideways scrolling can't clip it. */
  const place = () => {
    const b = button.getBoundingClientRect();
    menu.style.bottom = `${Math.round(innerHeight - b.top + 10)}px`;
    const width = menu.offsetWidth || 240;
    menu.style.left = `${Math.round(Math.max(12, Math.min(b.left + b.width / 2 - width / 2, innerWidth - width - 12)))}px`;
  };
  const outside = (e: Event) => { const path = e.composedPath(); if (!path.includes(menu) && !path.includes(button)) close(); };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { close(); button.focus(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = items(), at = list.indexOf(e.composedPath()[0] as HTMLButtonElement);
    list[(at + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length]?.focus();
  };
  const open = () => {
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    flip(button, 'open', true);
    place();
    addEventListener('pointerdown', outside, true);
    addEventListener('resize', place);
    menu.addEventListener('keydown', keys);
    (menu.querySelector<HTMLButtonElement>('.rooms-item.active') ?? items()[0])?.focus({ preventScroll: true });
  };
  function close() {
    if (menu.hidden) return;
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    flip(button, 'open', false);
    removeEventListener('pointerdown', outside, true);
    removeEventListener('resize', place);
    menu.removeEventListener('keydown', keys);
  }
  button.addEventListener('click', () => (menu.hidden ? open() : close()));
  button.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' && menu.hidden) { e.preventDefault(); open(); } });

  return {
    button, menu,
    update(lit) {
      let sum = 0;
      for (const [id, node] of counts) { const n = lit[id] || 0; sum += n; setText(node, n ? String(n) : ''); }
      setText(total, sum ? String(sum) : '');
    },
    destroy: close,
  };
}
