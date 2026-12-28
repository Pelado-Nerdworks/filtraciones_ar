/**
 * The published register.
 *
 * It is not written by hand. `public-register.json` is a snapshot exported from
 * the reviewed incidents of the private panel — only `state = reviewed` and
 * `kind = exposure` ever leave it — and `lib/register.ts` validates it before
 * the pages see a single record, so a snapshot that does not line up with the
 * approved assessment fails the build instead of reaching the site.
 *
 * Two editorial files travel with it, because the panel has no column for what
 * they hold: `data-categories.ts` (the categories of exposed data) and
 * `headlines.ts` (a short headline, since the exported summary is a full
 * paragraph). Both are checked by the loader, so neither can contradict the
 * approved assessment.
 *
 * Synthetic fixtures are not here any more: they live in
 * `tests/fixtures/synthetic-incidents.ts` and never reach a page.
 */

import type { Incident } from '../types/incident.ts';
import { buildRegister } from '../lib/register.ts';
import { DATA_CATEGORIES } from './data-categories.ts';
import { HEADLINES } from './headlines.ts';
import snapshot from './public-register.json' with { type: 'json' };

/** Every record the site publishes. */
export const INCIDENTS: readonly Incident[] = buildRegister(
  snapshot,
  DATA_CATEGORIES,
  HEADLINES,
);

/** When the snapshot was exported from the panel, as an ISO instant. */
export const REGISTER_GENERATED_AT: string = snapshot.generatedAt;

/** Short clause for "Fuente de los números: …". */
export const DATA_SOURCE_SHORT =
  'las fichas revisadas del registro, cada una con sus fuentes públicas enlazadas';
