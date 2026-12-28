/**
 * Client-side filtering for the home listing.
 *
 * Progressive enhancement: the page is already filtered server-side from the
 * query string, and the forms submit normally without this script. What it adds
 * is live filtering without a reload, plus a URL that stays shareable.
 *
 * It never rebuilds the table. Rows exist in the DOM and are toggled with the
 * `hidden` attribute, so the markup, the row order and the result count come
 * from the same source whether or not the script runs.
 */

/** Same fold as `lib/stats.ts`, duplicated here to keep this bundle dependency-free. */
function foldForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Same rule as `looksLikeIdNumber` in `lib/data-search.ts`, duplicated here for
 * the same reason as the fold above. A test compares both bodies character by
 * character, so they cannot drift apart.
 */
function looksLikeIdNumber(value: string): boolean {
  const digitsOnly = value.replace(/[\s.\-/]/g, '');
  return /^\d{6,}$/.test(digitsOnly);
}

interface State {
  /** Free text: an organization name or a kind of exposed data. The URL
      parameter stays `org` so older shared links keep working. */
  org: string;
  year: string;
  /** One of the verification groups of `lib/taxonomy.ts`, or '' for all. */
  state: string;
  risk: string;
}

const searchForm = document.querySelector<HTMLFormElement>('[data-search-form]');
const searchInput = document.querySelector<HTMLInputElement>('#buscador-org');
const searchClear = document.querySelector<HTMLButtonElement>('[data-search-clear]');
const filterForm = document.querySelector<HTMLFormElement>('[data-filter-form]');
const yearSelect = document.querySelector<HTMLSelectElement>('[data-filter-year]');
const stateSelect = document.querySelector<HTMLSelectElement>('[data-filter-state]');
const riskSelect = document.querySelector<HTMLSelectElement>('[data-filter-risk]');
const clearButton = document.querySelector<HTMLButtonElement>('[data-filter-clear]');
const rows = [...document.querySelectorAll<HTMLTableRowElement>('[data-row]')];
/**
 * Links to the fichas, in the listing and in the cards above it. Their own path
 * is captured once, because the active filters are appended to it on every
 * change so that the ficha can offer a return link to this very view.
 */
const fichaLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-ficha]')].map(
  (link) => ({ link, path: link.getAttribute('href') ?? '' }),
);
const emptyMessage = document.querySelector<HTMLElement>('[data-empty]');
const emptyIdMessage = document.querySelector<HTMLElement>('[data-empty-id]');
const resultCount = document.querySelector<HTMLElement>('[data-result-count]');

/**
 * Turn the inert chart bars into real buttons. They ship as `<span>`s so that
 * without this script nobody can focus a control that cannot do anything.
 */
function upgradeChartBars(): HTMLButtonElement[] {
  const bars = [...document.querySelectorAll<HTMLElement>('[data-chart-year]')];
  return bars.map((bar) => {
    if (bar instanceof HTMLButtonElement) return bar;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = bar.className;
    button.dataset['chartYear'] = bar.dataset['chartYear'] ?? '';
    button.append(...bar.childNodes);
    // The hidden label ends with the year count; say what pressing it does.
    button.append(
      Object.assign(document.createElement('span'), {
        className: 'sr-only',
        textContent: ' Filtrar el listado por este año',
      }),
    );
    bar.replaceWith(button);
    return button;
  });
}

let chartButtons: HTMLButtonElement[] = [];

// Nothing to enhance (an empty register, for instance): leave the page as is.
if (rows.length > 0 && searchInput && yearSelect && stateSelect && riskSelect) {
  chartButtons = upgradeChartBars();

  /**
   * Restore the filters from the query string, so a shared or reloaded URL
   * reopens the same view. Values that do not exist in the register are ignored
   * instead of producing an empty listing.
   */
  const params = new URLSearchParams(window.location.search);
  const requestedYear = params.get('anio') ?? '';
  const requestedState = params.get('estado') ?? '';
  const requestedRisk = params.get('riesgo') ?? '';
  const knownYears = new Set([...yearSelect.options].map((o) => o.value));
  // The option values come from `VERIFICATION_GROUPS`, so an unknown or
  // hand-edited `estado` falls back to «Todos» instead of emptying the listing.
  const knownStates = new Set([...stateSelect.options].map((o) => o.value));
  const knownRisks = new Set([...riskSelect.options].map((o) => o.value));

  const state: State = {
    org: params.get('org') ?? '',
    year: knownYears.has(requestedYear) ? requestedYear : '',
    state: knownStates.has(requestedState) ? requestedState : '',
    risk: knownRisks.has(requestedRisk) ? requestedRisk : '',
  };

  searchInput.value = state.org;
  yearSelect.value = state.year;
  stateSelect.value = state.state;
  riskSelect.value = state.risk;

  const es = (n: number): string => n.toLocaleString('es-AR');

  function apply(): void {
    const query = foldForSearch(state.org);
    let visible = 0;

    for (const row of rows) {
      // The query matches the organization or the kinds of data the leak
      // exposed. Both haystacks were folded at build time by the table, with
      // the terms in `lib/data-search.ts`, so "dni" finds the cases that
      // exposed a national id without this script knowing the taxonomy.
      const matchesText =
        query === '' ||
        (row.dataset['org'] ?? '').includes(query) ||
        (row.dataset['datos'] ?? '').includes(query);
      const matchesYear = state.year === '' || row.dataset['year'] === state.year;
      // The row carries its verification group, folded at build time, so this
      // never has to know which states belong together.
      const matchesState =
        state.state === '' || row.dataset['estado'] === state.state;
      const matchesRisk = state.risk === '' || row.dataset['risk'] === state.risk;
      const show = matchesText && matchesYear && matchesState && matchesRisk;
      row.hidden = !show;
      if (show) visible += 1;
    }

    // Nothing matched: say which kind of nothing it is. A document number is
    // not a search this site can answer — it holds no leaked record and no
    // identifier of anybody affected — so the generic "probá con otro año"
    // would be misleading advice.
    const askedForANumber = looksLikeIdNumber(state.org);
    if (emptyMessage) emptyMessage.hidden = visible > 0 || askedForANumber;
    if (emptyIdMessage) emptyIdMessage.hidden = visible > 0 || !askedForANumber;
    if (resultCount) {
      const shown =
        visible === rows.length
          ? `Mostrando las ${es(rows.length)} filtraciones del registro.`
          : `Mostrando ${es(visible)} de ${es(rows.length)} filtraciones.`;
      // Filtrar desmentidos por riesgo se puede, pero la columna va vacía a
      // propósito desde #61: el nivel es potencial y se explica en la ficha.
      // Decirlo en el recuento evita que la columna vacía parezca un error.
      resultCount.textContent =
        state.state === 'desmentidos'
          ? `${shown} En los casos desmentidos el riesgo es potencial y se explica en la ficha.`
          : shown;
    }

    for (const button of chartButtons) {
      const pressed = button.dataset['chartYear'] === state.year;
      button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    }

    const hasFilters =
      state.org !== '' ||
      state.year !== '' ||
      state.state !== '' ||
      state.risk !== '';
    if (clearButton) clearButton.hidden = !hasFilters;
    if (searchClear) searchClear.hidden = state.org === '';

    syncFichaLinks();
    syncUrl();
  }

  /**
   * The active filters, in the same names the URL uses.
   *
   * A query that looks like a document number never gets serialized: it matches
   * nothing by design, and a shareable URL — or a ficha link — carrying somebody
   * else's DNI is exactly what this site promises not to do. The other filters,
   * which say nothing about a person, are kept.
   */
  function filterQuery(): string {
    const params = new URLSearchParams();
    if (state.org !== '' && !looksLikeIdNumber(state.org)) params.set('org', state.org);
    if (state.year !== '') params.set('anio', state.year);
    if (state.state !== '') params.set('estado', state.state);
    if (state.risk !== '') params.set('riesgo', state.risk);
    return params.toString();
  }

  /**
   * Carry the filters into every ficha link, so the detail page can send the
   * reader back to the view they were looking at instead of the full listing.
   */
  function syncFichaLinks(): void {
    const query = filterQuery();
    for (const { link, path } of fichaLinks) {
      link.href = query === '' ? path : `${path}?${query}`;
    }
  }

  /** Keep the address bar in step, so a filtered view can be shared or reloaded. */
  function syncUrl(): void {
    if (window.location.protocol === 'file:') return;
    const url = new URL(window.location.href);
    const params = url.searchParams;
    for (const [key, value] of [
      // Same rule as `filterQuery`: a document number never reaches the address
      // bar, so it cannot be shared, bookmarked or left in a referrer.
      ['org', looksLikeIdNumber(state.org) ? '' : state.org],
      ['anio', state.year],
      ['estado', state.state],
      ['riesgo', state.risk],
    ] as const) {
      if (value === '') params.delete(key);
      else params.set(key, value);
    }
    url.search = params.toString();
    window.history.replaceState(null, '', url);
  }

  // Filtering is instant, so the forms must not navigate away.
  searchForm?.addEventListener('submit', (event) => event.preventDefault());
  filterForm?.addEventListener('submit', (event) => event.preventDefault());

  searchInput.addEventListener('input', () => {
    state.org = searchInput.value;
    apply();
  });

  searchClear?.addEventListener('click', () => {
    state.org = '';
    searchInput.value = '';
    searchInput.focus();
    apply();
  });

  yearSelect.addEventListener('change', () => {
    state.year = yearSelect.value;
    apply();
  });

  stateSelect.addEventListener('change', () => {
    state.state = stateSelect.value;
    apply();
  });

  riskSelect.addEventListener('change', () => {
    state.risk = riskSelect.value;
    apply();
  });

  clearButton?.addEventListener('click', () => {
    state.org = '';
    state.year = '';
    state.state = '';
    state.risk = '';
    searchInput.value = '';
    yearSelect.value = '';
    stateSelect.value = '';
    riskSelect.value = '';
    apply();
  });

  for (const button of chartButtons) {
    button.addEventListener('click', () => {
      const year = button.dataset['chartYear'] ?? '';
      // Clicking the active year clears it, which is what a toggle should do.
      state.year = state.year === year ? '' : year;
      yearSelect.value = state.year;
      apply();
    });
  }

  // "/" focuses the search, unless the user is already typing somewhere.
  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const active = document.activeElement;
    const isTyping =
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLSelectElement ||
      (active instanceof HTMLElement && active.isContentEditable);
    if (isTyping) return;
    event.preventDefault();
    searchInput.focus();
    searchInput.select();
  });

  apply();
}
