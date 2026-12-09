export type PagerOptions = {
  pageSize?: number;
  filter?: (card: HTMLElement) => boolean;
  sort?: (a: HTMLElement, b: HTMLElement) => number;
};

export type Pager = {
  refresh: (reset?: boolean) => void;
  readonly page: number;
};

const DEFAULT_PAGE_SIZE = 48;

// Cards stay in the HTML so crawlers and no-JS visitors see the full catalog.
// This module only decides which cards are visible on the current page.
export function initPager({ pageSize = DEFAULT_PAGE_SIZE, filter, sort }: PagerOptions = {}): Pager {
  const cards = [...document.querySelectorAll<HTMLElement>('.card[data-search]')];
  const pager = document.getElementById('pagination');
  const count = document.getElementById('result-count');
  const none = document.getElementById('no-results');
  const catalog = document.getElementById('catalog');

  const readPage = () => {
    const n = Number(new URLSearchParams(location.search).get('page'));
    return Number.isInteger(n) && n > 0 ? n : 1;
  };
  let page = readPage();
  let filtered: HTMLElement[] = cards;
  let totalPages = 1;

  const pageNumbers = (current: number, total: number) => {
    const wanted = new Set(
      [1, total, current - 1, current, current + 1].filter((n) => n >= 1 && n <= total),
    );
    const sorted = [...wanted].sort((a, b) => a - b);
    const out: Array<number | 'gap'> = [];
    sorted.forEach((n, i) => {
      if (i > 0 && n - sorted[i - 1] > 1) out.push('gap');
      out.push(n);
    });
    return out;
  };

  const writeUrl = (mode: 'push' | 'replace') => {
    const url = new URL(location.href);
    if (page > 1) url.searchParams.set('page', String(page));
    else url.searchParams.delete('page');
    const state = { page };
    if (mode === 'push') history.pushState(state, '', url.toString());
    else history.replaceState(state, '', url.toString());
  };

  const go = (target: number) => {
    if (target < 1 || target > totalPages || target === page) return;
    const forward = target > page;
    page = target;
    render();
    writeUrl('push');
    // Pagination buttons are recreated on render; restoring focus keeps
    // keyboard users from being dropped back to the top of the document.
    const buttons = pager ? [...pager.querySelectorAll<HTMLButtonElement>('button:not([disabled])')] : [];
    (forward ? buttons[buttons.length - 1] : buttons[0])?.focus({ preventScroll: true });
    const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    catalog?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  const addButton = (
    label: string,
    target: number,
    opts: { disabled?: boolean; current?: boolean; aria?: string } = {},
  ) => {
    if (!pager) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip' + (opts.current ? ' on' : '');
    button.textContent = label;
    if (opts.aria) button.setAttribute('aria-label', opts.aria);
    if (opts.current) button.setAttribute('aria-current', 'page');
    if (opts.disabled) button.disabled = true;
    else button.addEventListener('click', () => go(target));
    pager.appendChild(button);
  };

  function render() {
    totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    if (page > totalPages) page = totalPages;

    const start = (page - 1) * pageSize;
    const end = Math.min(start + pageSize, filtered.length);

    // Keep the DOM in display order so sorting reorders what the reader sees,
    // not only which cards make it onto the page.
    const parent = cards[0]?.parentElement;
    if (parent) for (const card of filtered) parent.appendChild(card);

    for (const card of cards) card.hidden = true;
    for (const card of filtered.slice(start, end)) card.hidden = false;

    if (none) none.hidden = filtered.length > 0 || cards.length === 0;
    if (count) {
      // Only show the count when it adds information: multiple pages or an active filter.
      count.hidden = filtered.length === cards.length && totalPages <= 1;
      count.textContent =
        filtered.length === 0
          ? 'No projects'
          : `Showing ${start + 1}–${end} of ${filtered.length}`;
    }

    if (!pager) return;
    pager.replaceChildren();
    pager.hidden = totalPages <= 1;
    if (totalPages <= 1) return;

    addButton('‹ Prev', page - 1, { disabled: page === 1, aria: 'Previous page' });
    for (const n of pageNumbers(page, totalPages)) {
      if (n === 'gap') {
        const gap = document.createElement('span');
        gap.className = 'sub';
        gap.textContent = '…';
        gap.style.alignSelf = 'center';
        pager.appendChild(gap);
      } else {
        addButton(String(n), n, { current: n === page, aria: `Page ${n}` });
      }
    }
    addButton('Next ›', page + 1, { disabled: page === totalPages, aria: 'Next page' });
  }

  const refresh = (reset = false) => {
    if (reset) page = 1;
    filtered = cards.filter((card) => !filter || filter(card));
    if (sort) filtered.sort(sort);
    render();
    writeUrl('replace');
  };

  // Browser Back/Forward restore the page from the URL instead of resetting to 1.
  addEventListener('popstate', () => {
    page = readPage();
    render();
  });

  return {
    refresh,
    get page() {
      return page;
    },
  };
}
