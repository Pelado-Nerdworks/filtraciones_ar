/**
 * The published register.
 *
 * It is not written by hand. `public-register.json` is a snapshot exported from
 * the reviewed incidents of the private panel — only `state = reviewed` and
 * `kind = exposure` ever leave it — and `lib/register.ts` validates it before
 * the pages see a single record, so a snapshot that does not line up with the
 * approved assessment fails the build instead of reaching the site.
 *
 * The headline and the categories of exposed data used to travel next to it in
 * two editorial files, because the panel had no column for either. They are
 * part of the record now, so publishing a new case no longer needs an entry
 * written by hand here. The loader still checks both, and still refuses a
 * snapshot whose categories do not derive the approved risk level.
 *
 * Synthetic fixtures are not here any more: they live in
 * `tests/fixtures/synthetic-incidents.ts` and never reach a page.
 */

import type { Incident } from '../types/incident.ts';
import { buildRegister } from '../lib/register.ts';
import snapshot from './public-register.json' with { type: 'json' };

/** Every record the site publishes. */
export const INCIDENTS: readonly Incident[] = buildRegister(snapshot);

/** When the snapshot was exported from the panel, as an ISO instant. */
export const REGISTER_GENERATED_AT: string = snapshot.generatedAt;

/** Short clause for "Fuente de los números: …". */
export const DATA_SOURCE_SHORT =
  'las fichas revisadas del registro, cada una con sus fuentes públicas enlazadas';
