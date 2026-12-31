/**
 * Turning the exported snapshot into the records the pages read.
 *
 * The private panel is the authority over what is publishable, over the risk
 * level of each case and — since schema 2 — over its headline and the
 * categories of data it exposed. This module is the checkpoint on the way in:
 * it accepts a snapshot only if everything lines up, and throws otherwise,
 * which fails the build instead of publishing something half-right.
 *
 * Two editorial files used to travel next to the snapshot, `data/headlines.ts`
 * and `data/data-categories.ts`, because the panel had no column for either.
 * That split meant a new case could not appear without a hand-written entry in
 * both and a merged pull request, so both fields moved into the panel and this
 * module reads them off the record. The checks did not move with them: they
 * run here too, because this site never publishes a record it cannot render
 * and never shows a level the review did not approve.
 *
 * What it checks, and why each one matters:
 *
 *  - the schema version, so a snapshot written by a newer exporter is never
 *    read as if it were this one;
 *  - a non-empty headline within {@link HEADLINE_MAX}. The exported
 *    `exposedSummary` is the full approved paragraph, which the detail page
 *    prints verbatim but a heading cannot carry, and no heading is ever cut
 *    out of it automatically;
 *  - a known `kind`, and the data categories that go with it: an exposure
 *    carries at least one, an interruption carries none. The kind comes off
 *    the record and is never guessed from an empty list, because a snapshot
 *    that lost its categories would then be published as an interruption;
 *  - every category in the known vocabulary and none repeated;
 *  - that those categories produce exactly the risk level the review approved.
 *    This site may not move a level, in either direction. An interruption has
 *    no categories to derive from and publishes at {@link LOWEST_RISK};
 *  - unique ids, well-formed dates, and sources that are public links.
 */

import type {
  DataCategory,
  Incident,
  IncidentKind,
  IncidentSource,
} from '../types/incident.ts';
import { CATEGORY_LABEL, deriveRisk } from './taxonomy.ts';

/** Snapshot shape this site knows how to read. */
export const SCHEMA_VERSION = 3;

/** Where a case with nothing exposed sits. Nothing lower exists. */
export const LOWEST_RISK = 'r1';

const KNOWN_KINDS = new Set<string>(['exposure', 'disruption']);

/**
 * Longest a headline may be, in characters. Fits a heading and a `<title>`.
 * The panel enforces the same limit on the way in; this is the second check,
 * on the way out, so a snapshot from an older panel cannot slip past it.
 */
export const HEADLINE_MAX = 90;

/** One record as the exporter writes it. */
export interface SnapshotRecord {
  readonly id: string;
  readonly date: string;
  readonly organization: string;
  readonly sector: string;
  readonly kind: string;
  readonly headline: string | null;
  readonly exposedSummary: string;
  readonly dataCategories: readonly string[];
  readonly risk: string;
  readonly verification: string;
  readonly peopleAffected: number | null;
  readonly sources: readonly IncidentSource[];
}

export interface Snapshot {
  readonly schemaVersion: number;
  readonly generatedAt: string;
  readonly incidents: readonly SnapshotRecord[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The vocabulary, taken from the labels so the two can never drift apart. */
const KNOWN_CATEGORIES = new Set<string>(Object.keys(CATEGORY_LABEL));

function fail(message: string): never {
  throw new Error(`Registro público: ${message}`);
}

function checkedSource(id: string, source: IncidentSource): IncidentSource {
  if (!DATE.test(source.publishedOn)) {
    fail(`la fuente de «${id}» tiene una fecha inválida: ${source.publishedOn}`);
  }
  if (!source.url.startsWith('https://')) {
    fail(`la fuente de «${id}» no es un enlace público: ${source.url}`);
  }
  if (source.outlet.trim() === '' || source.title.trim() === '') {
    fail(`la fuente de «${id}» no dice medio o título`);
  }
  return source;
}

function checkedHeadline(id: string, headline: string | null): string {
  if (headline === null || headline === undefined) {
    fail(`«${id}» salió del panel sin titular`);
  }
  const trimmed = headline.trim();
  if (trimmed === '') fail(`«${id}» tiene un titular vacío`);
  if (trimmed.length > HEADLINE_MAX) {
    fail(
      `el titular de «${id}» tiene ${trimmed.length} caracteres y el máximo es ${HEADLINE_MAX}. ` +
        'Acortalo en el panel: el resumen completo igual se publica en la ficha.',
    );
  }
  return trimmed;
}

function checkedKind(id: string, kind: string | null | undefined): IncidentKind {
  if (kind === undefined || kind === null || kind === '') {
    fail(`«${id}» salió del panel sin tipo de caso`);
  }
  if (!KNOWN_KINDS.has(kind)) fail(`«${id}» trae un tipo de caso desconocido: ${kind}`);
  return kind as IncidentKind;
}

function checkedCategories(
  id: string,
  kind: IncidentKind,
  categories: readonly string[] | null | undefined,
): readonly DataCategory[] {
  if (categories === undefined || categories === null) {
    fail(`«${id}» salió del panel sin categorías de datos`);
  }
  // A malformed export could carry a number, a string or an object where the
  // list goes. Reading `.length` off any of those throws a bare TypeError and
  // the build fails without saying which case broke it.
  if (!Array.isArray(categories)) {
    fail(`«${id}» trae las categorías de datos en algo que no es una lista`);
  }
  if (kind === 'disruption') {
    if (categories.length > 0) {
      fail(
        `«${id}» está cargado como interrupción y trae categorías de datos. ` +
          'Si quedaron datos expuestos, el caso es una exposición y va cargado como tal.',
      );
    }
    return [];
  }
  if (categories.length === 0) {
    fail(`«${id}» tiene una lista de categorías vacía`);
  }
  const seen = new Set<string>();
  for (const category of categories) {
    if (!KNOWN_CATEGORIES.has(category)) {
      fail(`«${id}» trae una categoría desconocida: ${category}`);
    }
    // A repeated category would be counted twice by every aggregate on the
    // site. The panel's table cannot refuse duplicates — that check needs a
    // subquery — so this is where they stop.
    if (seen.has(category)) fail(`«${id}» repite la categoría ${category}`);
    seen.add(category);
  }
  return categories as readonly DataCategory[];
}

/** Validate a snapshot and return the published records. */
export function buildRegister(snapshot: Snapshot): readonly Incident[] {
  if (snapshot.schemaVersion !== SCHEMA_VERSION) {
    fail(
      `el snapshot declara esquema ${snapshot.schemaVersion} y este sitio lee ${SCHEMA_VERSION}`,
    );
  }
  const seen = new Set<string>();
  return snapshot.incidents.map((record): Incident => {
    const id = record.id;
    if (seen.has(id)) fail(`el identificador «${id}» está repetido`);
    seen.add(id);
    if (!DATE.test(record.date)) fail(`«${id}» tiene una fecha inválida: ${record.date}`);

    const kind = checkedKind(id, record.kind);
    const dataCategories = checkedCategories(id, kind, record.dataCategories);
    if (kind === 'disruption') {
      if (record.risk !== LOWEST_RISK) {
        fail(
          `«${id}» es una interrupción y quedó revisado como ${record.risk}. ` +
            `Sin datos expuestos que lo sostengan, va en ${LOWEST_RISK}.`,
        );
      }
      // La cifra de personas es el alcance de una exposición: la ficha la
      // publica como «personas alcanzadas» y las estadísticas sólo la cuentan
      // en las filtraciones. En una interrupción diría, en la misma página,
      // que no se expusieron datos y que hay tantas personas alcanzadas.
      if (record.peopleAffected !== null) {
        fail(
          `«${id}» es una interrupción y trae una cifra de ${record.peopleAffected} ` +
            'personas alcanzadas. Sin datos expuestos no hay a quién contar: ' +
            'sacá la cifra en el panel, o cargá el caso como exposición.',
        );
      }
    } else {
      const derived = deriveRisk(dataCategories);
      if (derived !== record.risk) {
        fail(
          `«${id}» quedó revisado como ${record.risk} y sus categorías dan ${derived}. ` +
            'Corregí las categorías o revisá el nivel en el panel; acá no se cambia.',
        );
      }
    }

    return {
      id,
      date: record.date,
      organization: record.organization,
      sector: record.sector as Incident['sector'],
      kind,
      headline: checkedHeadline(id, record.headline),
      exposedSummary: record.exposedSummary,
      dataCategories,
      risk: record.risk as Incident['risk'],
      verification: record.verification as Incident['verification'],
      sources: record.sources.map((source) => checkedSource(id, source)),
      peopleAffected: record.peopleAffected,
    };
  });
}
