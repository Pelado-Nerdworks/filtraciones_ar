/**
 * Searching the register by organization *and* by kind of exposed data.
 *
 * The search box promises "una organización o un tipo de dato", and a reader
 * who types «DNI» or «contraseña» means a category of {@link DataCategory},
 * not a word in the summary. The categories are machine values, though, and
 * nobody types `national-id`, so every category carries the words people
 * actually write for it, in Argentine Spanish, alongside its
 * {@link CATEGORY_LABEL}.
 *
 * Two rules keep this from drifting into a second taxonomy:
 *
 * 1. the terms are *names of the same categories*, never new ones. There is one
 *    entry per `DataCategory` and the type checker enforces that;
 * 2. everything is compared folded — lower case, no accents — with the same
 *    {@link foldForSearch} the organization search uses, so «contraseña» and
 *    «contrasena» are one query and the client script can compare plain
 *    strings.
 *
 * The listing is a static build: the markup carries the folded haystack of each
 * row as a data attribute and the client only compares substrings. This module
 * is what produces that haystack, so the server-rendered page and the live
 * filter can never disagree about what a query means.
 */

import type { DataCategory, Incident, RiskLevel } from '../types/incident.ts';
import { CATEGORY_LABEL } from './taxonomy.ts';
import { foldForSearch, uniqueById, yearOf } from './stats.ts';

/**
 * Words a reader may type for each category, besides its label. They are
 * matched as substrings, so a shorter term covers its plural: «contrasena»
 * matches «contrasenas», and «tarjeta» matches «tarjeta bancaria».
 */
export const CATEGORY_TERMS: Readonly<Record<DataCategory, readonly string[]>> = {
  'national-id': ['DNI', 'documento', 'identidad'],
  'tax-id': ['CUIL', 'CUIT'],
  'payment-card': ['tarjeta', 'tarjeta de pago', 'tarjeta bancaria', 'crédito', 'débito'],
  'bank-account': ['CBU', 'alias', 'cuenta bancaria'],
  password: ['contraseña', 'contraseñas', 'clave', 'claves'],
  health: ['salud', 'historia clínica', 'historias clínicas', 'datos médicos'],
  address: ['domicilio', 'dirección'],
  phone: ['teléfono', 'celular'],
  email: ['correo', 'email', 'mail'],
  profile: ['perfil', 'usuario'],
};

/**
 * Does this query look like somebody's document number — a DNI, a CUIL or a
 * CUIT — rather than a search term?
 *
 * This site cannot answer that kind of query at all: it stores no leaked record
 * and no identifier of anybody affected, so it cannot say whether one
 * particular number appeared in a leak. The filter still returns nothing, as it
 * does for any query that matches no row; what this helper buys is the chance
 * to say *why* nothing matched, instead of a generic "no encontramos nada" that
 * reads like a broken search box.
 *
 * The rule is deliberately loose, because it only ever changes a message, never
 * a result: strip the separators people write numbers with (dots, dashes,
 * spaces, slashes) and ask whether what is left is six or more digits and
 * nothing else. "DNI", "CUIT", "RENAPER" and the year "2022" are not numbers of
 * that shape and keep their ordinary search behaviour.
 */
export function looksLikeIdNumber(value: string): boolean {
  const digitsOnly = value.replace(/[\s.\-/]/g, '');
  return /^\d{6,}$/.test(digitsOnly);
}

/** Every searchable word of one category: its label plus the terms above. */
export function categoryTerms(category: DataCategory): string[] {
  return [CATEGORY_LABEL[category], ...CATEGORY_TERMS[category]];
}

/**
 * The folded text a row offers for the data search, built from the categories
 * the record actually exposes. Terms are separated by spaces, so a query is a
 * plain substring test on one string.
 */
export function categorySearchText(categories: readonly DataCategory[]): string {
  const terms = categories.flatMap((category) => categoryTerms(category));
  return [...new Set(terms.map((term) => foldForSearch(term)))].join(' ');
}

/**
 * Words a reader may type to find an interruption. An interruption exposes no
 * data, so it carries no category terms and would otherwise answer only to the
 * organization's name — and «caída» is exactly what somebody looking for one
 * types.
 */
export const DISRUPTION_TERMS: readonly string[] = [
  'interrupción',
  'interrupciones',
  'caída',
  'caído',
  'servicio caído',
  'sin exposición de datos',
];

/** The folded terms a row offers for its kind. Empty for an exposure. */
export function kindSearchText(incident: Incident): string {
  if (incident.kind !== 'disruption') return '';
  return [...new Set(DISRUPTION_TERMS.map((term) => foldForSearch(term)))].join(' ');
}

/**
 * The folded haystack of one row: what it exposed, plus the words for its kind.
 * The listing markup carries exactly this string.
 */
export function rowSearchText(incident: Incident): string {
  const kind = kindSearchText(incident);
  const categories = categorySearchText(incident.dataCategories);
  return [categories, kind].filter((part) => part !== '').join(' ');
}

/** Everything one record answers to: its organization and the text above. */
export function incidentSearchText(incident: Incident): string {
  return `${foldForSearch(incident.organization)} ${rowSearchText(incident)}`;
}

/**
 * Does this record answer the query? An empty query matches everything, which
 * is what an empty search box should do.
 */
export function matchesSearch(incident: Incident, query: string): boolean {
  const folded = foldForSearch(query);
  return folded === '' || incidentSearchText(incident).includes(folded);
}

export interface HomeFilters {
  /** Free text: part of an organization name, or a kind of exposed data. */
  readonly search?: string | null;
  readonly year?: number | null;
  readonly risk?: RiskLevel | null;
}

/**
 * Apply the home filters. Unknown or empty values widen the result, never
 * narrow it, so a hand-edited query string cannot empty the listing by
 * accident.
 */
export function filterIncidents(
  incidents: readonly Incident[],
  filters: HomeFilters,
): Incident[] {
  const query = foldForSearch(filters.search ?? '');
  return uniqueById(incidents).filter((incident) => {
    if (query !== '' && !matchesSearch(incident, query)) {
      return false;
    }
    if (filters.year != null && yearOf(incident) !== filters.year) {
      return false;
    }
    if (filters.risk != null && incident.risk !== filters.risk) {
      return false;
    }
    return true;
  });
}
