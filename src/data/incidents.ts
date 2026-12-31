/**
 * The published register.
 *
 * It is not written by hand. `public-register.json` is a snapshot exported from
 * the reviewed incidents of the private panel — only `state = reviewed` ever
 * leaves it — and `lib/register.ts` validates it before the pages see a single
 * record, so a snapshot that does not line up with the approved assessment
 * fails the build instead of reaching the site.
 *
 * Since schema 3 the snapshot carries two kinds of case, and they are split
 * here rather than anywhere else: {@link INCIDENTS} is the register of
 * exposures, {@link DISRUPTIONS} the interruptions. Nothing about exposed data
 * counts an interruption, because there is no exposed data to count.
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
import { buildRegister, disruptionsOf, exposuresOf } from '../lib/register.ts';
import snapshot from './public-register.json' with { type: 'json' };

/** Every record the snapshot carries, exposures and interruptions alike. */
const PUBLISHED: readonly Incident[] = buildRegister(snapshot);

/**
 * The exposures: the register proper, and what `INCIDENTS` has always meant.
 * Every count, chart, filter, guide and search on this site reads this list, so
 * adding an interruption to the panel can never move a number about exposed
 * data.
 */
export const INCIDENTS: readonly Incident[] = exposuresOf(PUBLISHED);

/**
 * The interruptions: an organization confirmed an intrusion and no exposure of
 * personal data is established. They are published on their own pages, under
 * `/interrupcion/`, and listed apart from the register so neither reads as the
 * other.
 */
export const DISRUPTIONS: readonly Incident[] = disruptionsOf(PUBLISHED);

/** When the snapshot was exported from the panel, as an ISO instant. */
export const REGISTER_GENERATED_AT: string = snapshot.generatedAt;

/** Short clause for "Fuente de los números: …". */
export const DATA_SOURCE_SHORT =
  'las fichas revisadas del registro, cada una con sus fuentes públicas enlazadas';
