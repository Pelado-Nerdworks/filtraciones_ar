/**
 * The register, as brechasar.com reads it.
 *
 * Single source of truth: every record, category and headline comes from the
 * root app, whose loader validates the snapshot exported from the private
 * panel. `src/registro-ar/` holds a byte-for-byte copy of those modules, made
 * by `tools/sync-data.mjs` and checked by the tests, so this app builds on its
 * own without ever becoming a second, looser register. Nothing about a case is
 * typed here: if a figure or a label is not in the register, this site does not
 * say it.
 *
 * What this module adds is presentation only: the Spanish risk wording of
 * brechas.es (Muy alto / Alto / Medio / Bajo and its `level0`–`level3` bars),
 * date formatting for Argentina and a monogram to stand in for the company
 * logos that brechas.es has and we do not.
 *
 * Code and comments in English; user-facing strings in Argentine Spanish.
 */

import {
  DATA_SOURCE_SHORT,
  DISRUPTIONS,
  INCIDENTS,
  REGISTER_GENERATED_AT,
} from '../registro-ar/data/incidents.ts';
import {
  CATEGORY_LABEL,
  RISK_LABEL,
  RISK_ORDER,
  RISK_RULE,
  SECTOR_LABEL,
  VERIFICATION_GLYPH,
  VERIFICATION_LABEL,
  VERIFICATION_ORDER,
  VERIFICATION_RULE,
  VERIFICATION_GROUPS,
  VERIFICATION_SHORT_LABEL,
  isVerificationGroup,
  riskDisplay,
  verificationGroupOf,
} from '../registro-ar/lib/taxonomy.ts';
import type {
  RiskDisplay,
  RiskSurface,
  VerificationGroup,
} from '../registro-ar/lib/taxonomy.ts';
import type {
  DataCategory,
  Incident,
  IncidentKind,
  RiskLevel,
  Sector,
  VerificationState,
} from '../registro-ar/types/incident.ts';

export type {
  DataCategory,
  Incident,
  IncidentKind,
  RiskDisplay,
  RiskLevel,
  RiskSurface,
  Sector,
  VerificationGroup,
  VerificationState,
};
export {
  CATEGORY_LABEL,
  RISK_LABEL,
  RISK_ORDER,
  RISK_RULE,
  SECTOR_LABEL,
  VERIFICATION_GLYPH,
  VERIFICATION_GROUPS,
  VERIFICATION_LABEL,
  VERIFICATION_ORDER,
  VERIFICATION_RULE,
  VERIFICATION_SHORT_LABEL,
  REGISTER_GENERATED_AT,
  DATA_SOURCE_SHORT,
  isVerificationGroup,
  riskDisplay,
  verificationGroupOf,
};

const porFecha = (a: Incident, b: Incident): number =>
  a.date === b.date ? a.id.localeCompare(b.id) : b.date.localeCompare(a.date);

/**
 * Every published breach, newest first.
 *
 * Breaches only: the panel also publishes interruptions — a service that fell
 * over with no exposure of personal data that the review could establish — and
 * those are a different kind of record, kept apart in `INTERRUPCIONES`. Every
 * figure, filter, listing and feed of this site counts breaches, so a case with
 * nothing exposed never lands in a count of exposures.
 */
export const BRECHAS: readonly Incident[] = [...INCIDENTS].sort(porFecha);

/**
 * The interruptions, newest first. They have a page of their own and a block on
 * the home page; they are in no statistic, no listing and no filter of this
 * site, because they are not breaches.
 */
export const INTERRUPCIONES: readonly Incident[] = [...DISRUPTIONS].sort(
  porFecha,
);

/** Risk levels in the order brechas.es prints them, worst first. */
export const RIESGOS: readonly RiskLevel[] = ['r4', 'r3', 'r2', 'r1'];

/**
 * Index of the CSS class that draws the risk bars: `level0` is the worst.
 * The mapping is fixed — r4 → 0, r3 → 1, r2 → 2, r1 → 3 — and a test checks it,
 * because getting it wrong would show a card leak as if it were only a mailing
 * list.
 */
export function nivelRiesgo(riesgo: RiskLevel): number {
  return RIESGOS.indexOf(riesgo);
}

/** Path of a case, with the id of the snapshot as its slug. */
export const brechaPath = (brecha: Pick<Incident, 'id'>): string =>
  `/brecha/${brecha.id}/`;

/**
 * Path of an interruption. A directory of its own, not `/brecha/`: the URL is
 * the first thing a reader sees of a shared link, and it should not call an
 * interruption a breach.
 */
export const interrupcionPath = (
  interrupcion: Pick<Incident, 'id'>,
): string => `/interrupcion/${interrupcion.id}/`;

const formatoLargo = /* @__PURE__ */ new Intl.DateTimeFormat('es-AR', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const formatoCorto = /* @__PURE__ */ new Intl.DateTimeFormat('es-AR', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** `12 de marzo de 2026`, or `12 mar 2026` when `corta`. */
export const fecha = (iso: string, corta = false): string =>
  (corta ? formatoCorto : formatoLargo).format(new Date(iso));

export const anio = (iso: string): number => Number(iso.slice(0, 4));

/**
 * Up to two initials for an organization, used where brechas.es shows a logo.
 * We have no logo files and we are not going to hotlink anybody's, so the
 * monogram is drawn from the name itself: "PAMI (INSSJP)" → "PA".
 */
export function monograma(organizacion: string): string {
  // The alias in brackets is dropped: "PAMI (INSSJP)" reads as PAMI, so mixing
  // the initials of both names would name an organization that does not exist.
  const sinAlias = organizacion.replace(/\([^)]*\)/g, ' ');
  const nombre = /\p{L}/u.test(sinAlias) ? sinAlias : organizacion;
  const palabras = nombre
    .replace(/[()]/g, ' ')
    .split(/\s+/)
    .filter((palabra) => /\p{L}/u.test(palabra));
  const inicial = (palabra: string): string =>
    palabra.slice(0, 1).toLocaleUpperCase('es-AR');
  if (palabras.length === 0) return '·';
  if (palabras.length === 1) {
    return palabras[0]!.slice(0, 2).toLocaleUpperCase('es-AR');
  }
  return inicial(palabras[0]!) + inicial(palabras[1]!);
}

/** Labels of the exposed data, in the order the register lists them. */
export const etiquetasDatos = (
  categorias: readonly DataCategory[],
): string[] => categorias.map((categoria) => CATEGORY_LABEL[categoria]);

/** Years with at least one case, newest first. */
export function anios(brechas: readonly Incident[] = BRECHAS): number[] {
  return [...new Set(brechas.map((brecha) => anio(brecha.date)))].sort(
    (a, b) => b - a,
  );
}

/** Sectors with at least one case, by name. */
export function sectores(brechas: readonly Incident[] = BRECHAS): Sector[] {
  const presentes = new Set(brechas.map((brecha) => brecha.sector));
  return (Object.keys(SECTOR_LABEL) as Sector[]).filter((sector) =>
    presentes.has(sector),
  );
}

/** Oldest and newest case of the register. */
export function cobertura(brechas: readonly Incident[] = BRECHAS): {
  primera: string;
  ultima: string;
} {
  const fechas = brechas.map((brecha) => brecha.date).sort();
  return { primera: fechas[0] ?? '', ultima: fechas.at(-1) ?? '' };
}

/** Cases ordered by risk, worst first, then by date. Loses nobody. */
export function porRiesgo(brechas: readonly Incident[]): Incident[] {
  return [...brechas].sort((a, b) =>
    RISK_ORDER[b.risk] === RISK_ORDER[a.risk]
      ? b.date.localeCompare(a.date)
      : RISK_ORDER[b.risk] - RISK_ORDER[a.risk],
  );
}

/**
 * The cases the home page highlights: the worst risk first, and the most recent
 * within each level. brechas.es says "las más graves de los últimos 30 días";
 * this register is smaller and older, so we say "las más graves del registro"
 * and order by risk and date instead of cutting by a window that would often be
 * empty.
 *
 * A denied case never gets in. The strip is read as "the worst of the register"
 * and the risk bar is its loudest element: a case the organization denies would
 * be presented there as the most serious thing we know, on the strength of a
 * level that holds only if the case turns out to be true. It keeps its page,
 * its row in the listing and its stored level; what it does not get is the
 * headline. The listing's own risk ordering — `porRiesgo` — is untouched, so no
 * filter or sort loses a case.
 */
export function masGraves(
  brechas: readonly Incident[] = BRECHAS,
  cantidad = 4,
): Incident[] {
  return porRiesgo(
    brechas.filter(
      (brecha) => riskDisplay(brecha.verification, 'listado') !== 'oculto',
    ),
  ).slice(0, cantidad);
}
