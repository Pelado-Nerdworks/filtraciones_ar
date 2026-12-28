/**
 * Turning the exported snapshot into the records the pages read.
 *
 * The private panel is the authority over what is publishable and over the risk
 * level of each case. This module is the checkpoint on the way in: it accepts a
 * snapshot only if everything lines up, and throws otherwise, which fails the
 * build instead of publishing something half-right.
 *
 * What it checks, and why each one matters:
 *
 *  - the schema version, so a snapshot written by a newer exporter is never
 *    read as if it were this one;
 *  - a data-category entry for every record. The panel has no column for them,
 *    so they are written in `data/data-categories.ts`; a new case has to be
 *    assessed there before it can appear;
 *  - a short headline for every record, from `data/headlines.ts`. The exported
 *    `exposedSummary` is the full approved paragraph, which the detail page
 *    prints verbatim but a heading cannot carry, and no heading is ever cut
 *    out of it automatically;
 *  - that those categories produce exactly the risk level the review approved.
 *    This site may not move a level, in either direction;
 *  - unique ids, well-formed dates, and sources that are public links.
 */

import type { DataCategory, Incident, IncidentSource } from '../types/incident.ts';
import { HEADLINE_MAX } from '../data/headlines.ts';
import { deriveRisk } from './taxonomy.ts';

/** Snapshot shape this site knows how to read. */
export const SCHEMA_VERSION = 1;

/** One record as the exporter writes it. */
export interface SnapshotRecord {
  readonly id: string;
  readonly date: string;
  readonly organization: string;
  readonly sector: string;
  readonly exposedSummary: string;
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

export type CategoryMap = Readonly<Record<string, readonly DataCategory[]>>;
export type HeadlineMap = Readonly<Record<string, string>>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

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

function checkedHeadline(id: string, headlines: HeadlineMap): string {
  const headline = headlines[id];
  if (headline === undefined) {
    fail(`«${id}» no tiene titular breve en headlines.ts`);
  }
  const trimmed = headline.trim();
  if (trimmed === '') fail(`«${id}» tiene un titular vacío`);
  if (trimmed.length > HEADLINE_MAX) {
    fail(
      `el titular de «${id}» tiene ${trimmed.length} caracteres y el máximo es ${HEADLINE_MAX}. ` +
        'Acortalo a mano: el resumen completo igual se publica en la ficha.',
    );
  }
  return trimmed;
}

/** Validate a snapshot and return the published records. */
export function buildRegister(
  snapshot: Snapshot,
  categories: CategoryMap,
  headlines: HeadlineMap,
): readonly Incident[] {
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

    const dataCategories = categories[id];
    if (dataCategories === undefined) {
      fail(`«${id}» no tiene categorías de datos en data-categories.ts`);
    }
    if (dataCategories.length === 0) {
      fail(`«${id}» tiene una lista de categorías vacía`);
    }
    const derived = deriveRisk(dataCategories);
    if (derived !== record.risk) {
      fail(
        `«${id}» quedó revisado como ${record.risk} y sus categorías dan ${derived}. ` +
          'Corregí las categorías o revisá el nivel en el panel; acá no se cambia.',
      );
    }

    return {
      id,
      date: record.date,
      organization: record.organization,
      sector: record.sector as Incident['sector'],
      headline: checkedHeadline(id, headlines),
      exposedSummary: record.exposedSummary,
      dataCategories,
      risk: record.risk as Incident['risk'],
      verification: record.verification as Incident['verification'],
      sources: record.sources.map((source) => checkedSource(id, source)),
      peopleAffected: record.peopleAffected,
    };
  });
}
