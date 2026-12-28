/**
 * Search and filters of the listing.
 *
 * The pages are static: every row of the register is rendered at build time and
 * the browser only hides the ones that do not match, so the listing works with
 * JavaScript off (it shows everything) and the state travels in the URL
 * (`?q=&anio=&estado=&riesgo=&sector=&orden=`) so a filtered view can be shared.
 *
 * The matching rules are the root app's, imported rather than rewritten:
 * `matchesSearch` compares the organization and the terms of the exposed-data
 * categories, and `looksLikeIdNumber` recognises somebody typing a document
 * number — which this site answers with an explanation, never with a lookup.
 */

import {
  categorySearchText,
  looksLikeIdNumber,
  matchesSearch,
} from '../registro-ar/lib/data-search.ts';
import { foldForSearch } from '../registro-ar/lib/stats.ts';
import { RISK_ORDER, anio, porRiesgo, verificationGroupOf } from './registro.ts';
import type {
  Incident,
  RiskLevel,
  Sector,
  VerificationGroup,
} from './registro.ts';

export { categorySearchText, foldForSearch, looksLikeIdNumber, matchesSearch };

export type Orden = 'reciente' | 'mayor-riesgo';

export interface Filtros {
  /** Free text: organization or kind of data. */
  readonly q?: string;
  readonly anio?: string;
  /** Grupo de estados de verificación; vacío es «todos». */
  readonly estado?: VerificationGroup;
  readonly riesgo?: RiskLevel;
  readonly sector?: Sector;
  readonly orden?: Orden;
}

/** Cases that match every filter given. An empty filter does not filter. */
export function filtrar(
  brechas: readonly Incident[],
  { q, anio: año, estado, riesgo, sector }: Filtros,
): Incident[] {
  return brechas.filter(
    (brecha) =>
      (!q || matchesSearch(brecha, q)) &&
      (!año || String(anio(brecha.date)) === año) &&
      (!estado || verificationGroupOf(brecha.verification) === estado) &&
      (!riesgo || brecha.risk === riesgo) &&
      (!sector || brecha.sector === sector),
  );
}

/** `reciente` (the default) or `mayor-riesgo`. */
export function ordenar(brechas: readonly Incident[], orden?: Orden): Incident[] {
  if (orden !== 'mayor-riesgo') return [...brechas];
  return porRiesgo(brechas);
}

/** Query string of a filtered view, without the empty values. */
export function consulta(filtros: Filtros): string {
  const parametros = new URLSearchParams();
  for (const clave of ['q', 'anio', 'estado', 'riesgo', 'sector', 'orden'] as const) {
    const valor = filtros[clave];
    if (valor) parametros.set(clave, valor);
  }
  const texto = parametros.toString();
  return texto ? '?' + texto : '';
}

/** Sort weight of a risk level, highest first. Re-exported for the tests. */
export const pesoRiesgo = (riesgo: RiskLevel): number => RISK_ORDER[riesgo];
