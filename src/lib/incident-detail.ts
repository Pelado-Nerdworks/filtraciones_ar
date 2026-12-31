/**
 * Everything the public detail page says about one incident, derived from the
 * record itself.
 *
 * The rule that governs this module: the page may only state what the record
 * holds. The record now carries its public sources with their dates, so that
 * section is real, and the approved summary is printed verbatim by the page
 * itself rather than being paraphrased into a bullet here. The other sections
 * the approved mockup shows — a timeline of events, a change history, a quote
 * from the organization — are not in the exported snapshot, and nothing here
 * invents them: where a section has no data, the page says so in words instead
 * of showing a plausible-looking filler.
 *
 * Code and comments are in English; user-facing strings are in Argentine
 * Spanish, following the same convention as `lib/taxonomy.ts`.
 */

import type {
  DataCategory,
  Incident,
  RiskLevel,
  VerificationState,
} from '../types/incident.ts';
import {
  CATEGORY_LABEL,
  CONFIRMED_VERIFICATIONS,
  RISK_LABEL,
  RISK_RULE,
  RISK_RULES,
  SECTOR_LABEL,
  VERIFICATION_GROUPS,
  VERIFICATION_LABEL,
  isVerificationGroup,
} from './taxonomy.ts';
import { looksLikeIdNumber } from './data-search.ts';
import { foldForSearch, uniqueById } from './stats.ts';
import { formatCount, formatLongDate } from './format.ts';

/** Path of the public detail page of an incident. */
export function detailPath(incident: Pick<Incident, 'id'>): string {
  return `/filtracion/${incident.id}`;
}

/**
 * Categories that put the incident at its published risk level, in the order of
 * {@link RISK_RULES}. This is what lets the page explain *why* a level was
 * assigned without a human writing the explanation per record.
 */
export function riskTriggers(incident: Incident): DataCategory[] {
  const rule = RISK_RULES.find(([level]) => level === incident.risk);
  if (rule === undefined) return [];
  return rule[1].filter((category) => incident.dataCategories.includes(category));
}

/** "DNI y CUIL o CUIT", "correos, teléfonos y domicilios". */
export function joinWithAnd(parts: readonly string[]): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
}

export function categoryLabels(incident: Incident): string[] {
  return incident.dataCategories.map((category) => CATEGORY_LABEL[category]);
}

/**
 * What we can say we know. Every bullet is a restatement of a field, so the
 * list is never empty and never ahead of the record.
 */
/**
 * The one line that tells a reader which kind of case this is, in the words the
 * whole site uses for it. `null` for an exposure: there the data categories say
 * it, and a notice on every page would say nothing.
 */
export const DISRUPTION_LABEL =
  'Interrupción del servicio, sin exposición de datos registrada';

export function disruptionNotice(incident: Incident): string | null {
  if (incident.kind !== 'disruption') return null;
  return 'Este caso entró al registro como una interrupción: el ataque dejó servicios caídos y no hay exposición de datos personales registrada. No lo contamos como una filtración.';
}

export function knownFacts(incident: Incident): string[] {
  // Labels like «DNI» or «CBU o alias» are acronyms: they are never lowercased.
  // The approved summary is not repeated here: the page prints it whole under
  // the heading, so a bullet restating it would say the same thing twice.
  const facts: string[] = [];

  if (incident.kind === 'disruption') {
    facts.push(
      'No hay datos personales expuestos registrados: lo que documentamos es la caída del servicio.',
      `El riesgo queda en el nivel más bajo del registro, ${RISK_LABEL[incident.risk].toLocaleLowerCase('es-AR')}, justamente porque no hay datos expuestos que lo sostengan. No es una evaluación de la gravedad del ataque.`,
    );
  } else {
    facts.push(
      `Categorías de datos involucradas: ${joinWithAnd(categoryLabels(incident))}.`,
    );

    const triggers = riskTriggers(incident).map((c) => CATEGORY_LABEL[c]);
    // «es» for a confirmed case, «sería» for one nobody confirmed: the level is
    // derived from the data the case claims, so without a confirmation it is a
    // consequence waiting on one, not something the register found.
    const verb = CONFIRMED_VERIFICATIONS.includes(incident.verification)
      ? `es ${RISK_LABEL[incident.risk].toLocaleLowerCase('es-AR')}`
      : `sería ${RISK_LABEL[incident.risk].toLocaleLowerCase('es-AR')}, si el caso se confirma,`;
    facts.push(
      triggers.length > 0
        ? `El riesgo ${verb} porque entre esos datos hay ${joinWithAnd(triggers)}. La regla vale para todas las fichas: ${RISK_RULE[incident.risk]}`
        : `El riesgo ${verb.replace(/,$/, '')}.`,
    );
  }

  if (incident.peopleAffected !== null) {
    facts.push(
      `Se informó un alcance de ${formatCount(incident.peopleAffected)} personas. Lo tomamos como piso: es la cifra informada, no una medición nuestra.`,
    );
  }

  facts.push(
    incident.sources.length > 0
      ? `De dónde sale la ficha: ${joinWithAnd(
          incident.sources.map((source) => source.outlet),
        )}, con los enlaces al pie.`
      : 'De dónde sale la ficha: la revisión interna todavía no dejó una fuente pública enlazada.',
  );
  facts.push(
    `Fecha del caso: ${formatLongDate(incident.date)}. Es la fecha que fijó la revisión; las notas que citamos pueden ser posteriores y llevan su propia fecha.`,
  );

  return facts;
}

/**
 * What is still open, by verification state. These are consequences of the
 * state, not claims about the case: each one is true for every record in that
 * state, which is exactly why it can be derived.
 */
const OPEN_BY_VERIFICATION: Record<VerificationState, string> = {
  verified:
    'Que la organización se pronuncie. Lo publicado lo comprobamos con una fuente propia, pero todavía no hay reconocimiento de su parte.',
  'org-confirmed':
    'El alcance exacto. La organización reconoció el caso; el detalle de cuánta gente alcanzó no lo pudimos verificar de forma independiente.',
  'in-review':
    'La verificación está en curso: esta ficha puede cambiar de estado, y cuando cambie va a quedar anotado.',
  reported:
    'Que alguien lo confirme. Por ahora la ficha se apoya en el reporte que recibimos y nada más.',
  unconfirmed:
    'Todo lo central: no pudimos confirmarlo ni con una fuente propia ni con la organización. Queda publicado con esa advertencia, no como un hecho probado.',
  denied:
    'La organización lo desmiente. Dejamos la ficha publicada con el desmentido a la vista y no afirmamos que haya ocurrido.',
};

export function openQuestions(incident: Incident): string[] {
  const open: string[] = [OPEN_BY_VERIFICATION[incident.verification]];

  if (incident.kind === 'disruption') {
    // The question a reader of an interruption actually has is whether data
    // got out after all. Saying «no» would be a claim the record does not
    // hold: what it holds is that nothing of the sort is on record.
    open.push(
      'Si además de la caída quedaron datos expuestos. En lo que vimos no hay exposición de datos registrada, y lo que no vimos no lo afirmamos: si aparece, la ficha pasa a ser una filtración y lo decimos.',
      'Qué pasó exactamente adentro. El detalle técnico del ataque no suele hacerse público, y no lo reconstruimos por nuestra cuenta.',
    );
    return open;
  }

  if (incident.peopleAffected === null) {
    open.push(
      'A cuánta gente alcanzó. No hay una cifra informada y no la estimamos: preferimos el hueco antes que un número inventado.',
    );
  }

  open.push(
    'Si el conjunto de datos sigue circulando. El registro documenta el caso; no sigue el rastro del material ni lo busca.',
  );

  if (!incident.dataCategories.includes('password')) {
    open.push(
      'Si además de lo listado quedaron expuestas contraseñas. En lo que vimos no aparecen, y lo que no vimos no lo afirmamos.',
    );
  }

  return open;
}

/**
 * The notice a reader has to see before anything else when the organization did
 * not confirm the case.
 *
 * Since the editorial change of 2026-12-25 the register publishes cases nobody
 * confirmed, because waiting for a confirmation that often never arrives left
 * the register either empty or late. The whole weight of that decision rests on
 * saying it out loud: a chip in a status strip is not enough, so the page prints
 * this straight under the heading, before the summary, with no JavaScript
 * involved.
 *
 * `null` for a confirmed case. That is the point: if every page carried a
 * notice, none of them would say anything.
 */
export interface UnconfirmedNotice {
  /** The one sentence that must be read, in bold on the page. */
  readonly statement: string;
  /** What the record rests on instead. Never a claim about the case itself. */
  readonly detail: string;
}

export function unconfirmedNotice(incident: Incident): UnconfirmedNotice | null {
  if (CONFIRMED_VERIFICATIONS.includes(incident.verification)) return null;

  const basis =
    incident.sources.length > 0
      ? 'La ficha se basa en fuentes públicas; si la organización responde, la actualizamos.'
      : 'La ficha todavía no tiene una fuente pública enlazada; si la organización responde, la actualizamos.';

  if (incident.verification === 'denied') {
    return {
      statement: 'La organización desmintió este caso.',
      detail:
        'Dejamos la ficha publicada con el desmentido a la vista y no afirmamos que el caso haya ocurrido.',
    };
  }
  return {
    statement:
      incident.verification === 'in-review'
        ? 'La organización todavía no confirmó este caso.'
        : 'La organización no confirmó este caso.',
    detail: basis,
  };
}

/**
 * What a shared link has to say before anything else.
 *
 * A title and a description travel without the page: in a timeline, in a chat
 * preview or in a search result, «Brecha en Hospital Español de Mendoza (2026)»
 * reads as a confirmed breach even though the organization denied it. So the
 * state goes in front of both, in the register's own words.
 *
 * `null` for a confirmed case: those previews stay exactly as they are.
 */
export function previewPrefix(incident: Incident): string | null {
  if (CONFIRMED_VERIFICATIONS.includes(incident.verification)) return null;
  return incident.verification === 'denied'
    ? 'Desmentido por la organización'
    : 'Sin confirmar';
}

/**
 * The same thing as a full sentence, for the longer description where there is
 * room to say who says it and what the register does with it.
 */
export function previewSentence(incident: Incident): string | null {
  if (CONFIRMED_VERIFICATIONS.includes(incident.verification)) return null;
  switch (incident.verification) {
    case 'denied':
      return 'La organización desmintió este caso.';
    case 'in-review':
      return 'La organización todavía no confirmó este caso.';
    default:
      return 'Nadie confirmó este caso todavía.';
  }
}

/**
 * `Desmentido por la organización: …`, or the text untouched for a confirmed
 * case. Callers that have a length budget shorten the *text*, never the prefix.
 */
export function withPreviewPrefix(incident: Incident, text: string): string {
  const prefix = previewPrefix(incident);
  return prefix === null ? text : `${prefix}: ${text}`;
}

export interface AdviceStep {
  readonly title: string;
  readonly body: string;
}

/**
 * Practical steps, chosen by the categories actually exposed. The order is
 * fixed: first the right that applies to every case, then the advice specific
 * to these data, then where to complain.
 */
export function adviceSteps(incident: Incident): AdviceStep[] {
  const has = (...categories: DataCategory[]): boolean =>
    categories.some((category) => incident.dataCategories.includes(category));

  // An interruption exposed nothing, so the advice that follows from exposed
  // data does not apply. Printing it anyway would suggest the reader has
  // something to clean up.
  if (incident.kind === 'disruption') {
    return [
      {
        title: 'No hay datos expuestos registrados en este caso',
        body: 'Por eso esta ficha no trae los pasos que siguen a una filtración: no hay un dato puntual del que cuidarse. Que no haya exposición registrada no es lo mismo que una investigación cerrada, así que seguí lo que informe la organización —y lo que diga el organismo que esté mirando el caso— y volvé a esta ficha: si aparece una exposición, la actualizamos.',
      },
      {
        title: 'Desconfiá de quien te escriba por la caída',
        body: 'Un servicio caído que fue noticia es una excusa cómoda para un engaño: nadie de la organización te va a pedir claves, códigos ni pagos por teléfono o por mensaje para «restablecer» tu cuenta. Ante cualquier mensaje que te apure, entrá al sitio oficial por tu cuenta.',
      },
      {
        title: 'Podés pedir información sobre tus datos',
        body: 'Acreditá tu identidad y pedile a la organización información sobre los datos que tiene sobre vos y sobre qué pasó. El plazo para responderte es de 10 días corridos desde la intimación fehaciente, por el artículo 14 de la Ley 25.326. Si no te responden, el reclamo va a la Agencia de Acceso a la Información Pública.',
      },
    ];
  }

  const steps: AdviceStep[] = [
    {
      title: 'Pedí acceso a tus datos personales',
      body: 'Acreditá tu identidad y pedile a la organización información sobre los datos que tiene sobre vos. Usá un medio que te deje probar qué pediste y cuándo lo recibieron. El plazo para responderte es de 10 días corridos desde la intimación fehaciente, por el artículo 14 de la Ley 25.326. También podés preguntar qué datos se expusieron en este caso.',
    },
  ];

  if (has('health')) {
    steps.push({
      title: 'Desconfiá de quien te hable de tu salud',
      body: 'Con estos datos alguien puede llamarte o escribirte diciendo que es de tu obra social o del prestador y nombrar tu tratamiento para que le creas. Ninguno te va a pedir claves, códigos ni pagos por teléfono o por mensaje.',
    });
  }

  if (has('payment-card', 'bank-account')) {
    steps.push({
      title: 'Revisá tus movimientos y avisá al banco',
      body: 'Mirá los resúmenes de las últimas semanas y reportá cualquier consumo que no reconozcas. El banco puede desconocer el cargo y, si hace falta, cambiar la tarjeta o el alias. No hace falta que esperes a que te avisen.',
    });
  }

  if (has('national-id', 'tax-id')) {
    steps.push({
      title: 'Estate atento a trámites a tu nombre',
      body: 'Con el DNI o el CUIL alguien puede intentar abrir cuentas o pedir créditos haciéndose pasar por vos. Revisá cada tanto tu informe crediticio y, si aparece algo que no reconocés, desconocelo por escrito ante la entidad.',
    });
  }

  if (has('password')) {
    steps.push({
      title: 'Cambiá esa contraseña y no la repitas',
      body: 'Cambiala en el sitio de la organización y en cualquier otro lado donde uses la misma. Si repetís claves, alcanza con una filtración para que entren a todo lo demás.',
    });
  } else {
    steps.push({
      title: 'No hace falta que cambies contraseñas por esto',
      body: 'En lo que quedó registrado no hay contraseñas. Si usás la misma clave en varios sitios, cambiarla igual es buena idea, pero no es una consecuencia de este caso.',
    });
  }

  if (has('phone', 'email', 'address')) {
    steps.push({
      title: 'Esperá mensajes que parezcan legítimos',
      body: 'Con el nombre, el correo, el teléfono o el domicilio, un engaño se vuelve mucho más creíble. Ante cualquier mensaje que te apure, entrá al sitio o llamá al número oficial por tu cuenta, nunca por el enlace que te mandaron.',
    });
  }

  steps.push({
    title: 'Si no te responden, podés reclamar',
    body: 'El reclamo va a la Agencia de Acceso a la Información Pública, que es la autoridad de aplicación de la ley de datos personales en Argentina.',
  });

  return steps;
}

export interface OrganizationLink {
  /** Incidents of the same organization, this one included. */
  readonly count: number;
  /** Listing filtered by that organization. */
  readonly href: string;
  readonly label: string;
}

/** Link back to the listing, scoped to the organization of this incident. */
export function organizationLink(
  incident: Incident,
  incidents: readonly Incident[],
): OrganizationLink {
  const count = uniqueById(incidents).filter(
    (other) => other.organization === incident.organization,
  ).length;
  const query = new URLSearchParams({
    org: foldForSearch(incident.organization),
  });
  return {
    count,
    href: `/?${query.toString()}#listado`,
    label:
      count > 1
        ? `Ver los ${formatCount(count)} casos de esta organización`
        : 'Ver esta organización en el listado',
  };
}

/**
 * One-sentence standfirst, assembled from the two axes.
 *
 * Verification goes first. A reader who stops after the first clause has to
 * leave with what we could check, not with how bad it would be: the second is
 * only worth anything once the first is settled.
 */
export function standfirst(incident: Incident): string {
  const state = VERIFICATION_LABEL[incident.verification].toLocaleLowerCase(
    'es-AR',
  );
  const level = RISK_LABEL[incident.risk].toLocaleLowerCase('es-AR');
  const confirmed = CONFIRMED_VERIFICATIONS.includes(incident.verification);
  if (incident.kind === 'disruption') {
    return `${SECTOR_LABEL[incident.sector]}. Sobre la verificación, lo que podemos decir hoy es: ${state}; el riesgo queda en ${level} porque no hay exposición de datos registrada.`;
  }
  return confirmed
    ? `${SECTOR_LABEL[incident.sector]}. Sobre la verificación, lo que podemos decir hoy es: ${state}; el riesgo es ${level} por el tipo de datos expuestos.`
    : `${SECTOR_LABEL[incident.sector]}. Sobre la verificación, lo que podemos decir hoy es: ${state}; el riesgo sería ${level} por el tipo de datos denunciados, si el caso se confirma.`;
}

/**
 * The risk as secondary text, for a case nobody confirmed.
 *
 * `null` when the case is confirmed: there the level is a finding of the
 * register and the page prints it plainly. Everywhere else the level is
 * conditional, and the condition travels with it in the same sentence — a
 * «Riesgo: muy alto» floating next to a denial is the error this replaces.
 */
export function potentialRiskNote(incident: Incident): string | null {
  if (CONFIRMED_VERIFICATIONS.includes(incident.verification)) return null;
  const level = RISK_LABEL[incident.risk].toLocaleLowerCase('es-AR');
  // An interruption has no reported exposure to be confirmed: its level says
  // there is nothing exposed, and that does not hang on a confirmation.
  if (incident.kind === 'disruption') {
    return `Riesgo ${level}: no hay exposición de datos registrada en este caso.`;
  }
  const data =
    incident.verification === 'denied' ? 'denunciados' : 'reportados';
  return `Riesgo potencial: ${level}, en caso de confirmarse la exposición de los datos ${data}.`;
}

/** Accepted filter values, so a hand-edited query string cannot be echoed back. */
const RISK_VALUES: readonly RiskLevel[] = ['r1', 'r2', 'r3', 'r4'];

export interface ListingFilters {
  readonly org: string;
  readonly year: string;
  /** One of the verification groups, or '' when the listing showed them all. */
  readonly state: string;
  readonly risk: string;
}

/**
 * Read the listing filters carried in the detail page URL, so the back link can
 * reopen the same view. Anything unexpected is dropped rather than carried on:
 * the values travel through a query string the reader can edit by hand.
 */
export function readListingFilters(search: string): ListingFilters {
  const params = new URLSearchParams(search);
  const org = (params.get('org') ?? '').slice(0, 80).trim();
  const year = params.get('anio') ?? '';
  const state = params.get('estado') ?? '';
  const risk = params.get('riesgo') ?? '';
  return {
    org: looksLikeIdNumber(org) ? '' : org,
    year: /^\d{4}$/.test(year) ? year : '',
    state: isVerificationGroup(state) ? state : '',
    risk: (RISK_VALUES as readonly string[]).includes(risk) ? risk : '',
  };
}

export function hasFilters(filters: ListingFilters): boolean {
  return (
    filters.org !== '' ||
    filters.year !== '' ||
    filters.state !== '' ||
    filters.risk !== ''
  );
}

/** Listing URL that reopens the filtered view the reader came from. */
export function backToListingHref(filters: ListingFilters): string {
  const params = new URLSearchParams();
  if (filters.org !== '') params.set('org', filters.org);
  if (filters.year !== '') params.set('anio', filters.year);
  if (filters.state !== '') params.set('estado', filters.state);
  if (filters.risk !== '') params.set('riesgo', filters.risk);
  const query = params.toString();
  return query === '' ? '/#listado' : `/?${query}#listado`;
}

/** Plain-language description of the filters being kept, for the back link. */
export function describeFilters(filters: ListingFilters): string {
  const parts: string[] = [];
  if (filters.org !== '') parts.push(`organización «${filters.org}»`);
  if (filters.year !== '') parts.push(`año ${filters.year}`);
  if (filters.state !== '') {
    const group = VERIFICATION_GROUPS.find(
      (candidate) => candidate.value === filters.state,
    );
    if (group) {
      parts.push(`estado ${group.label.toLocaleLowerCase('es-AR')}`);
    }
  }
  if (filters.risk !== '') {
    parts.push(`riesgo ${RISK_LABEL[filters.risk as RiskLevel].toLocaleLowerCase('es-AR')}`);
  }
  return joinWithAnd(parts);
}
