/**
 * The card site of filtraciones.ar: the directory its cards live in, and the
 * fingerprint of how it draws them.
 *
 * It sits in its own module because computing the fingerprint needs the mark,
 * and the mark is read with Vite's `?raw` import — which only resolves inside a
 * build. The page and the endpoint import this; the tests build their own
 * `CardSite` from the same file read off disk, so they stay runnable under
 * `node --test`.
 */

import isotipo from '../../public/isotipo.svg?raw';
import type { CardSite } from './og-card.ts';
import { SITE_THEME, cardLook } from './og-draw.ts';

export const OG_SITE: CardSite = {
  dir: '/og/filtracion',
  look: cardLook(SITE_THEME, isotipo),
};

/**
 * Where the cards of the disruptions go. Same drawing — the look is the one
 * above, not a second fingerprint that could drift from it — and a directory
 * of their own: the URL of the card travels in the `og:image` tag, and a
 * disruption's picture should not be served from a path that says
 * «filtracion».
 */
export const OG_DISRUPTION_SITE: CardSite = {
  dir: '/og/interrupcion',
  look: OG_SITE.look,
};
