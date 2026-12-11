/*
 * One page (fork addition): on a tablet or computer the overview fills the screen exactly, with nothing to scroll.
 *
 * The wide cards (weather, lights) stand on the left, the half-height tiles in a column on the right, sharing the
 * height. If a card's content still doesn't fit, the cards are scaled down in small steps until it does. Phones,
 * Customise and `one_page: false` keep the normal scrolling page. Unfolding a tile lets the page scroll until it's folded.
 */
const MIN_WIDTH = 860, MIN_HEIGHT = 560, MIN_ZOOM = .6;
const WIDE = 'flatwhite-weather-card,flatwhite-heating-card,flatwhite-upcoming-card,.lights-section,.rooms-card,flatwhite-energy-card,flatwhite-network-card,.glances';

/** How many grid rows there are, and how many each left-hand card (by weight) and each right-hand tile takes. */
export function fitRows(weights: number[], right: number) {
  // Four rows to a tile, so the left-hand cards can end between two tiles.
  const rows = right ? right * Math.max(4, Math.ceil(weights.length / right)) : weights.reduce((a, b) => a + b, 0);
  const total = weights.reduce((a, b) => a + b, 0);
  const left = weights.map((w) => Math.max(1, Math.floor(rows * w / total)));
  // Spare rows go to the heaviest card; with too many taken, the biggest gives them back.
  for (let spare = rows - left.reduce((a, b) => a + b, 0); spare && left.length; spare -= Math.sign(spare)) {
    const i = spare > 0 ? weights.indexOf(Math.max(...weights)) : left.indexOf(Math.max(...left));
    left[i] += Math.sign(spare);
  }
  return { rows, left, right: right ? rows / right : 0 };
}

const inner = (e: HTMLElement) => e.shadowRoot?.querySelector<HTMLElement>('article') ?? e;

export class PageFit {
  private ro?: ResizeObserver;
  private timer?: ReturnType<typeof setInterval>;
  private done = '';

  /** `overview`: arrange the cards. Otherwise (a map page) only fill the screen. */
  constructor(private host: HTMLElement, private page: HTMLElement, private bento: HTMLElement, private overview: boolean) {}

  start() {
    if (this.ro || !this.host.isConnected) return;
    this.ro = new ResizeObserver(() => this.apply());
    this.ro.observe(this.host);
    addEventListener('resize', this.resized);
    this.page.addEventListener('click', this.clicked);
    // Cards change by themselves (a song title, a program starting): look now and then whether everything still fits.
    this.timer = setInterval(() => this.apply(), 5000);
    this.apply();
  }
  stop() {
    this.ro?.disconnect();
    this.ro = undefined;
    removeEventListener('resize', this.resized);
    this.page.removeEventListener('click', this.clicked);
    clearInterval(this.timer);
    this.done = '';
  }
  private resized = () => this.apply();
  private clicked = (e: Event) => {
    if (e.composedPath().some((n) => n instanceof HTMLElement && n.classList.contains('more'))) setTimeout(() => this.apply(), 0);
  };

  private get cards() { return ([...this.bento.children] as HTMLElement[]); }

  private apply() {
    if (!this.host.isConnected || !this.host.clientWidth) return;
    const height = Math.floor(innerHeight - Math.max(0, this.host.getBoundingClientRect().top + scrollY));
    const fits = this.host.clientWidth >= MIN_WIDTH && height >= MIN_HEIGHT;
    const open = this.cards.some((c) => inner(c).classList.contains('open'));
    const now = fits ? `${this.host.clientWidth}x${height}${open ? ' open' : ''}` : 'off';
    if (now === this.done && (now === 'off' || open || !this.overflows())) return;
    this.done = now;
    this.page.classList.toggle('fit', fits);
    this.page.classList.toggle('unfolded', fits && open);
    this.page.style.setProperty('--fit-height', `${height}px`);
    if (!this.overview) return;
    this.arrange(fits);
    if (fits && open) return; // the page may grow now; the scale stays, so nothing jumps
    this.bento.style.setProperty('zoom', '1');
    if (!fits) return;
    for (let zoom = 1; zoom > MIN_ZOOM && this.overflows(); ) {
      zoom -= .04;
      this.bento.style.setProperty('zoom', zoom.toFixed(2));
    }
  }

  private arrange(fits: boolean) {
    const activities = this.page.querySelector('.activities'), header = this.page.querySelector('.page-header');
    // "Happening now" moves up beside the greeting, saving its own row.
    if (activities && header) {
      if (fits && activities.parentElement !== header) header.insertBefore(activities, header.lastElementChild);
      else if (!fits && activities.parentElement === header) header.after(activities);
    }
    const grouped = !!this.bento.querySelector('.group-tile');
    const shown: HTMLElement[] = [];
    for (const c of this.cards) {
      c.style.gridRow = c.style.gridColumn = '';
      c.toggleAttribute('fit', fits);
      // With a light tile per room the rooms list would show the same rooms twice; the room bar leads to them too.
      const spare = fits && grouped && c.matches('.rooms-card');
      c.classList.toggle('fit-hidden', spare);
      if (!spare && !c.hidden) shown.push(c);
    }
    if (!fits) return;
    const order = (c: HTMLElement) => Number(getComputedStyle(c).order) || 0;
    shown.sort((a, b) => order(a) - order(b));
    const left = shown.filter((c) => c.matches(WIDE)), right = shown.filter((c) => !c.matches(WIDE));
    const plan = fitRows(left.map((c) => c.matches('.lights-section') ? (c.querySelector('.lights-grid[data-slim]') ? 6 : 10) : c.matches('flatwhite-heating-card,flatwhite-upcoming-card') ? 3 : c.matches('flatwhite-weather-card[slim]') ? 4 : 7), right.length);
    this.bento.style.setProperty('--fit-rows', String(plan.rows));
    let row = 1;
    left.forEach((c, i) => { c.style.gridColumn = right.length ? '1' : '1 / -1'; c.style.gridRow = `${row} / span ${plan.left[i]}`; row += plan.left[i]; });
    right.forEach((c, i) => { c.style.gridColumn = left.length ? '2' : '1 / -1'; c.style.gridRow = `${i * plan.right + 1} / span ${plan.right}`; });
    const grid = this.bento.querySelector<HTMLElement>('.lights-grid');
    // Fork: room tiles without their scenes are low, so they go wider: two rows where they fit.
    if (grid) grid.style.setProperty('--fit-cols', String(grid.dataset.slim !== undefined ? 6 : Math.min(5, Math.max(3, Math.ceil(grid.childElementCount / 3)))));
  }

  /** Does any card's content not fit its place? */
  private overflows() {
    if (!this.overview) return false;
    return this.cards.some((c) => {
      const boxes = c.matches('.lights-section') ? [c, ...c.querySelectorAll<HTMLElement>('.light-tile')] : [inner(c)];
      return boxes.some((b) => b.scrollHeight > b.clientHeight + 2);
    });
  }
}
