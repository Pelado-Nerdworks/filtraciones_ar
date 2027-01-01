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
 *  - the kind of each case. Since schema 3 the panel publishes interruptions
 *    too, and the two are checked against different rules: an exposure must
 *    name what it exposed, an interruption must name nothing, because nothing
 *    was established. Mixing them up is what this check is for;
 *  - a non-empty headline within {@link HEADLINE_MAX}. The exported
 *    `exposedSummary` is the full approved paragraph, which the detail page
 *    prints verbatim but a heading cannot carry, and no heading is ever cut
 *    out of it automatically;
 *  - at least one data category per record, every one of them in the known
 *    vocabulary and none repeated;
 *  - that those categories produce exactly the risk level the review approved.
 *    This site may not move a level, in either direction;
 *  - the sector and the verification state against the vocabularies this site
 *    can name. The panel takes the sector as free text, so a word with no
 *    label here would publish a record with an empty sector and nothing else
 *    out of place;
 *  - unique ids, well-formed dates, and sources that are public links.
 */

import type {
  DataCategory,
  Incident,
  IncidentKind,
  IncidentSource,
  Sector,
  VerificationState,
} from '../types/incident.ts';
import {
  CATEGORY_LABEL,
  deriveRisk,
  SECTOR_LABEL,
  VERIFICATION_LABEL,
} from './taxonomy.ts';

/** Snapshot shape this site knows how to read. */
export const SCHEMA_VERSION = 3;

/** The kinds the exporter may send. A fourth one has to be handled, not guessed. */
const KINDS: readonly IncidentKind[] = ['exposure', 'disruption'];

/**
 * Level a record with no exposed data is published at. The panel floors an
 * interruption here because its scale has no step below the lowest one; the
 * site refuses any other level on such a record rather than printing a figure
 * the categories cannot support.
 */
const DISRUPTION_RISK = 'r1';

/**
 * Longest a headline may be, in characters. Fits a heading and a `<title>`.
 * The panel enforces the same limit on the way in; this is the second check,
 * on the way out, so a snapshot from an older panel cannot slip past it.
 */
export const HEADLINE_MAX = 90;

/** One record as the exporter writes it. */
export interface SnapshotRecord {
  readonly id: string;
  readonly kind: string;
  readonly date: string;
  readonly organization: string;
  readonly sector: string;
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
  /** How many of the records are exposures. The exporter counts them, not rows. */
  readonly exposureCount?: number;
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

function checkedCategories(
  id: string,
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

/**
 * The sector and the verification state of one record, checked against the
 * vocabularies this site can name.
 *
 * Both travel as free text: the panel's form takes the sector as a plain
 * string, and a state could be added there before it is added here. Neither
 * mistake breaks anything loudly — the label tables have no entry for the new
 * word, so the record publishes with an empty sector or an empty state while
 * every other record looks right. That is exactly the half-right publication
 * this module exists to stop, so it stops the build and the fix goes back to
 * the panel, which is where the vocabulary is decided.
 */
function checkedSector(id: string, sector: string | null | undefined): Sector {
  if (sector === undefined || sector === null) {
    fail(`«${id}» salió del panel sin sector`);
  }
  if (!Object.hasOwn(SECTOR_LABEL, sector)) {
    fail(
      `«${id}» trae un sector que este sitio no sabe nombrar: ${sector}. ` +
        `Corregilo en el panel a uno de: ${Object.keys(SECTOR_LABEL).join(', ')}.`,
    );
  }
  return sector as Sector;
}

function checkedVerification(
  id: string,
  verification: string | null | undefined,
): VerificationState {
  if (verification === undefined || verification === null) {
    fail(`«${id}» salió del panel sin estado de verificación`);
  }
  if (!Object.hasOwn(VERIFICATION_LABEL, verification)) {
    fail(
      `«${id}» trae un estado de verificación que este sitio no sabe nombrar: ${verification}`,
    );
  }
  return verification as VerificationState;
}

function checkedKind(id: string, kind: string | null | undefined): IncidentKind {
  if (kind === undefined || kind === null) {
    fail(`«${id}» salió del panel sin decir si es exposición o interrupción`);
  }
  if (!KINDS.includes(kind as IncidentKind)) {
    fail(`«${id}» trae un tipo de caso desconocido: ${kind}`);
  }
  return kind as IncidentKind;
}

/**
 * The categories and the risk level of one record, checked against each other.
 *
 * An exposure must name what it exposed and its level must be exactly the one
 * those categories derive. An interruption established no exposure at all, so
 * the only thing it may carry is an empty list, the floor level and no figure
 * of people: a category on an interruption, a level above the floor, or a
 * reach where there is nothing to reach, means the panel and the site disagree
 * about what the case is, and that stops the build.
 */
function checkedExposure(
  id: string,
  kind: IncidentKind,
  record: SnapshotRecord,
): readonly DataCategory[] {
  if (kind === 'disruption') {
    // The shape is checked here too, for the same reason `checkedCategories`
    // checks it: a malformed export carrying a string or an object where the
    // list goes must stop the build, not be read as «no categories». That
    // function cannot be reused on this branch — it refuses an empty list,
    // which is the one thing an interruption is allowed to carry.
    if (!Array.isArray(record.dataCategories)) {
      fail(
        `«${id}» es una interrupción y no trae una lista de categorías de datos. ` +
          'Sin exposición acreditada el panel exporta una lista vacía, nunca otra cosa.',
      );
    }
    if (record.dataCategories.length > 0) {
      fail(
        `«${id}» es una interrupción y trae categorías de datos expuestos: ` +
          `${record.dataCategories.join(', ')}. Si hubo exposición, el caso no es una interrupción.`,
      );
    }
    if (record.risk !== DISRUPTION_RISK) {
      fail(
        `«${id}» es una interrupción y quedó revisada como ${record.risk}. ` +
          `Sin datos expuestos el nivel no se puede derivar y solo se publica ${DISRUPTION_RISK}.`,
      );
    }
    // La cifra de personas es el alcance de una exposición: sin datos expuestos
    // no hay a quién contar. Ninguna página ni el servidor MCP la imprimen en
    // una interrupción, así que una cifra cargada acá no saldría mal publicada:
    // se perdería en silencio. Mejor que pare el build, para que la decisión
    // vuelva al panel —sacar la cifra o cargar el caso como exposición— en vez
    // de quedar un dato revisado que el sitio descarta sin avisarle a nadie.
    if (record.peopleAffected !== null) {
      fail(
        `«${id}» es una interrupción y trae una cifra de ${record.peopleAffected} ` +
          'personas alcanzadas. Sin datos expuestos no hay a quién contar: ' +
          'sacá la cifra en el panel, o cargá el caso como exposición.',
      );
    }
    return [];
  }
  const dataCategories = checkedCategories(id, record.dataCategories);
  const derived = deriveRisk(dataCategories);
  if (derived !== record.risk) {
    fail(
      `«${id}» quedó revisado como ${record.risk} y sus categorías dan ${derived}. ` +
        'Corregí las categorías o revisá el nivel en el panel; acá no se cambia.',
    );
  }
  return dataCategories;
}

/** Validate a snapshot and return the published records, exposures and interruptions alike. */
export function buildRegister(snapshot: Snapshot): readonly Incident[] {
  if (snapshot.schemaVersion !== SCHEMA_VERSION) {
    fail(
      `el snapshot declara esquema ${snapshot.schemaVersion} y este sitio lee ${SCHEMA_VERSION}`,
    );
  }
  const seen = new Set<string>();
  const records = snapshot.incidents.map((record): Incident => {
    const id = record.id;
    if (seen.has(id)) fail(`el identificador «${id}» está repetido`);
    seen.add(id);
    if (!DATE.test(record.date)) fail(`«${id}» tiene una fecha inválida: ${record.date}`);

    const kind = checkedKind(id, record.kind);
    const dataCategories = checkedExposure(id, kind, record);

    return {
      id,
      kind,
      date: record.date,
      organization: record.organization,
      sector: checkedSector(id, record.sector),
      headline: checkedHeadline(id, record.headline),
      exposedSummary: record.exposedSummary,
      dataCategories,
      risk: record.risk as Incident['risk'],
      verification: checkedVerification(id, record.verification),
      sources: record.sources.map((source) => checkedSource(id, source)),
      peopleAffected: record.peopleAffected,
    };
  });
  // The exporter counts exposures itself. Comparing the two numbers catches a
  // snapshot whose metadata and rows disagree — the kind of mismatch that would
  // otherwise show up as a census that is off by one and nothing else.
  const exposures = records.filter((record) => record.kind === 'exposure').length;
  if (snapshot.exposureCount !== undefined && snapshot.exposureCount !== exposures) {
    fail(
      `el snapshot dice ${snapshot.exposureCount} exposiciones y trae ${exposures}`,
    );
  }
  return records;
}

/**
 * The exposures, which is what the census, the risk levels, the charts and the
 * guides are about. Everything that counts or explains exposed data reads this.
 */
export function exposuresOf(records: readonly Incident[]): readonly Incident[] {
  return records.filter((record) => record.kind === 'exposure');
}

/**
 * The interruptions: confirmed intrusions with no established exposure. They
 * are published, each on its own page, and deliberately kept out of every
 * aggregate about exposed data.
 */
export function disruptionsOf(records: readonly Incident[]): readonly Incident[] {
  return records.filter((record) => record.kind === 'disruption');
}
