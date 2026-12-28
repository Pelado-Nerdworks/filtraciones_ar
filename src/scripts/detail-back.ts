/**
 * Keeps the listing filters alive across the detail page.
 *
 * The listing writes its filters into the links it renders, so arriving here the
 * URL already carries them. This script turns them back into a return link.
 *
 * Progressive enhancement: with the script off, every back link already points
 * at `/#listado`, which is a correct — if unfiltered — way home. The filters are
 * read from a query string the reader can edit, so they are validated in
 * `readListingFilters` and only ever written as text, never as markup.
 */

import {
  backToListingHref,
  describeFilters,
  hasFilters,
  readListingFilters,
} from '../lib/incident-detail.ts';

const filters = readListingFilters(window.location.search);

if (hasFilters(filters)) {
  const href = backToListingHref(filters);
  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-volver]')) {
    link.href = href;
  }

  const note = document.querySelector<HTMLElement>('[data-volver-nota]');
  if (note) {
    note.textContent = `Se mantienen los filtros: ${describeFilters(filters)}.`;
    note.hidden = false;
  }
}
