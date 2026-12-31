/**
 * Everything the public page of a disruption says, derived from the record.
 *
 * A disruption is the other kind of record the panel publishes: a service that
 * fell over or was suspended, with no exposure of personal data that we could
 * establish. It is deliberately *not* a filtración, and this module exists so
 * the difference is stated in words on the page instead of being left to the
 * reader to infer from a missing chip.
 *
 * What follows from that: no risk level, no data categories, no guides and no
 * steps to take — the steps of a ficha come from the data that leaked, and
 * here nothing leaked. What stays is who, when, what the organization said,
 * what nobody verified, and the sources.
 *
 * Code and comments are in English; user-facing strings are in Argentine
 * Spanish, following the same convention as `lib/taxonomy.ts`.
 */

import type { Incident } from '../types/incident.ts';
import {
  CONFIRMED_VERIFICATIONS,
  SECTOR_LABEL,
  VERIFICATION_LABEL,
} from './taxonomy.ts';
import { foldForSearch, uniqueById } from './stats.ts';
import { formatCount, formatLongDate } from './format.ts';

/** Path of the public page of a disruption. */
export function disruptionPath(record: Pick<Incident, 'id'>): string {
  return `/interrupcion/${record.id}`;
}

export interface DisruptionNotice {
  /** The one line a reader has to leave with, even if they read nothing else. */
  readonly statement: string;
  /** Why the page looks different from a ficha, and what would change it. */
  readonly detail: string;
}

/**
 * The notice every disruption carries, at the top, before the summary.
 *
 * It is the same text on every one of them on purpose: it is not a finding
 * about this case, it is what the kind of record means. A reader who lands
 * here from a shared link has to know in the first line that this is not a
 * filtración.
 */
export const DISRUPTION_NOTICE: DisruptionNotice = {
  statement: 'Interrupción de servicio: no hay exposición de datos acreditada.',
  detail:
    'Esta ficha no documenta una filtración. Registra un incidente que dejó un servicio caído, suspendido o degradado, sin datos personales expuestos que hayamos podido acreditar. Por eso no lleva riesgo estimado ni categorías de datos, y no cuenta en el censo de filtraciones. Si alguna vez se acredita que hubo datos expuestos, la ficha cambia de tipo y pasa a llevar su riesgo.',
};

/**
 * One-sentence standfirst. Same shape as the one of a ficha, minus the risk
 * clause: there is no level to state here, and printing one anyway would be
 * asserting that something was exposed.
 */
export function disruptionStandfirst(record: Incident): string {
  const state = VERIFICATION_LABEL[record.verification].toLocaleLowerCase(
    'es-AR',
  );
  return `${SECTOR_LABEL[record.sector]}. Interrupción de servicio. Sobre la verificación, lo que podemos decir hoy es: ${state}.`;
}

/**
 * What we can say we know. Every bullet restates a field of the record, so the
 * list is never empty and never ahead of what was reviewed.
 */
export function disruptionFacts(record: Incident): string[] {
  const facts: string[] = [
    `El ${formatLongDate(record.date)} se registró una interrupción en ${record.organization}, del sector ${SECTOR_LABEL[record.sector].toLocaleLowerCase('es-AR')}.`,
  ];
  facts.push(
    record.verification === 'org-confirmed'
      ? 'La propia organización confirmó el incidente. Lo que informó está en el resumen de arriba, tal como lo aprobamos.'
      : CONFIRMED_VERIFICATIONS.includes(record.verification)
        ? 'Pudimos verificar el incidente con fuentes públicas. Lo que comprobamos está en el resumen de arriba, tal como lo aprobamos.'
        : 'El incidente está reportado pero todavía no lo dimos por verificado. El resumen de arriba dice qué se afirmó y quién lo afirmó.',
  );
  facts.push(
    'No registramos datos personales expuestos en este caso: ni la organización ni las fuentes públicas que seguimos acreditaron una exposición.',
  );
  if (record.sources.length > 0) {
    facts.push(
      `Lo que publicamos sale de ${formatCount(record.sources.length)} ${record.sources.length === 1 ? 'nota pública' : 'notas públicas'}, enlazadas más abajo con su fecha.`,
    );
  }
  return facts;
}

/**
 * What is still open. The first item is the one that decides whether this
 * record stays a disruption, so it goes first and never drops off the list.
 */
export function disruptionOpenQuestions(record: Incident): string[] {
  const open: string[] = [
    'Si hubo acceso a datos personales. Hasta hoy nadie lo acreditó públicamente; si se acredita, esta ficha pasa a ser una filtración con su riesgo estimado.',
    'Qué alcance tuvo la interrupción y a cuántas personas dejó sin servicio. No tenemos una cifra propia y no la estimamos.',
  ];
  if (record.verification === 'org-confirmed') {
    open.push(
      'Si alguna fuente independiente verifica lo que informó la organización. Por ahora lo que sabemos del incidente viene de ella.',
    );
  }
  return open;
}

export interface OrganizationExposures {
  /** Exposures of the same organization already in the register. */
  readonly count: number;
  /** Listing filtered by that organization, or `null` when it has none. */
  readonly href: string | null;
  readonly label: string;
}

/**
 * Link to the exposures of the same organization, when it has any.
 *
 * A disruption is not in the listing, so a link filtered by its organization
 * can land on an empty listing. When that is the case this returns no link at
 * all rather than sending the reader to a «no hay resultados».
 */
export function organizationExposures(
  record: Incident,
  exposures: readonly Incident[],
): OrganizationExposures {
  // Counted with the predicate the listing itself applies: the table folds each
  // organization into `data-org` and `scripts/home-filters.ts` keeps the rows
  // whose folded name contains the folded query. Exact string equality here
  // would promise a number the listing does not show as soon as the register
  // holds two spellings of the same organization.
  const needle = foldForSearch(record.organization);
  const count = uniqueById(exposures).filter((other) =>
    foldForSearch(other.organization).includes(needle),
  ).length;
  if (count === 0) {
    return {
      count,
      href: null,
      label: `No hay filtraciones de ${record.organization} en el registro.`,
    };
  }
  const query = new URLSearchParams({ org: needle });
  return {
    count,
    href: `/?${query.toString()}#listado`,
    label:
      count > 1
        ? `Ver las ${formatCount(count)} filtraciones de esta organización`
        : 'Ver la filtración de esta organización en el listado',
  };
}
