/**
 * The eight "¿Se filtraron tus datos?" guides, as brechasar.com serves them.
 *
 * The content is the root app's, verbatim: what the data is, what can happen,
 * what a person can do, and the published cases that exposed it. This module
 * only changes where they live (`/guias/<slug>/` instead of `/guia/<slug>/`)
 * and the brand in the `<title>`.
 *
 * The guardrails of the original hold here: no invented law, deadline, phone
 * number or URL, one external link at most (the AAIP's own page), no promise
 * that any of it fixes anything, and the case list derived from the register —
 * plus the sentence that says this site cannot look up a particular DNI or CUIT,
 * because it holds no leaked data and no identifier of anybody.
 */

import {
  AAIP_URL,
  GUIDES,
  casesForGuide,
  guideBySlug,
  guideForCategory,
} from '../registro-ar/lib/guides.ts';
import type { Guide } from '../registro-ar/lib/guides.ts';
import type { DataCategory, Incident } from './registro.ts';

export type { Guide };
export { AAIP_URL };

export const GUIAS: readonly Guide[] = GUIDES;

/** Path of a guide on this site. brechas.es uses `/guias/<dato>/` and so do we. */
export const guiaPath = (slug: string): string => `/guias/${slug}/`;

export const guiaPorSlug = (slug: string): Guide | undefined =>
  guideBySlug(slug);

/** The guide that covers a category, or `undefined` (as for `profile`). */
export const guiaDeCategoria = (categoria: DataCategory): Guide | undefined =>
  guideForCategory(categoria);

/** Published cases that exposed any of the data of a guide, newest first. */
export const casosDeGuia = (
  guia: Guide,
  brechas: readonly Incident[],
): Incident[] => casesForGuide(guia, brechas);

/**
 * The sentence every guide carries. It is the same promise the root site makes
 * and the reason this register can exist at all: we document cases, we do not
 * hold the leaked material.
 */
export const AVISO_SIN_CONSULTA =
  'Este sitio no guarda datos filtrados ni identificadores de personas, así que no puede decirte si tu número puntual apareció en una filtración. Lo que sí hace es documentar los casos públicos y explicarte qué podés hacer.';
