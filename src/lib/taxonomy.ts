/**
 * Risk rules and the Spanish labels shown in the interface.
 *
 * Code and comments are in English; every user-facing string in this file is in
 * Argentine Spanish, because this is the single place where the interface
 * vocabulary is defined.
 */

import type {
  DataCategory,
  RiskLevel,
  Sector,
  VerificationState,
} from '../types/incident.ts';

/** Sort weight, highest risk first. */
export const RISK_ORDER: Record<RiskLevel, number> = {
  r4: 4,
  r3: 3,
  r2: 2,
  r1: 1,
};

export const RISK_LABEL: Record<RiskLevel, string> = {
  r4: 'Muy alto',
  r3: 'Alto',
  r2: 'Medio',
  r1: 'Bajo',
};

/** Short explanation of each level, shown in the methodology box. */
export const RISK_RULE: Record<RiskLevel, string> = {
  r4: 'Salud, o tarjeta que permita pagos.',
  r3: 'DNI, CUIL, CBU, contraseñas.',
  r2: 'Contacto o perfil.',
  r1: 'Solo el correo.',
};

export const VERIFICATION_LABEL: Record<VerificationState, string> = {
  verified: 'Verificado',
  'org-confirmed': 'Confirmado por la organización',
  'in-review': 'En verificación',
  reported: 'Reportado, sin confirmar',
  unconfirmed: 'No pudimos confirmar',
  // Who denies it is the point: «Desmentido» on its own reads like a verdict of
  // ours, and this register never decides that something did not happen.
  denied: 'Desmentido por la organización',
};

/**
 * Shorter wording for the dense card footers, where two chips share one line.
 * Only the states that need it are listed; the rest fall back to
 * {@link VERIFICATION_LABEL}, which is what the table and the ficha always use.
 *
 * `reported` lost «Reportado» on 2026-12-25. On its own that word reads like a
 * kind of case rather than the state of the checking, and now that the register
 * publishes cases nobody confirmed, the short label has to carry that by itself.
 */
export const VERIFICATION_SHORT_LABEL: Partial<
  Record<VerificationState, string>
> = {
  'org-confirmed': 'Confirmado',
  reported: 'Sin confirmar',
  unconfirmed: 'Sin confirmar',
  // The long label names the organization; in a card footer the word on its own
  // is unambiguous, because the card is about one organization and nothing else.
  denied: 'Desmentido',
};

/**
 * Glyph that accompanies each verification label. Decorative: the label always
 * carries the meaning, so screen readers can ignore the glyph.
 */
export const VERIFICATION_GLYPH: Record<VerificationState, string> = {
  verified: '✓',
  'org-confirmed': '✓',
  'in-review': '◐',
  reported: '○',
  unconfirmed: '—',
  denied: '✕',
};

export const VERIFICATION_RULE: Partial<Record<VerificationState, string>> = {
  verified: 'Fuente primaria propia.',
  'org-confirmed': 'Lo reconoció la organización.',
  'in-review': 'Consulta enviada, en trabajo.',
  reported: 'Lo reportaron y todavía no lo comprobamos.',
  denied: 'La organización lo niega.',
};

/**
 * The states in which somebody actually confirmed the case: we did, with a
 * primary source of our own, or the organization acknowledged it.
 *
 * Since the editorial change of 2026-12-25 the register also publishes cases
 * nobody confirmed, which is why this list is needed: every record outside it
 * carries a prominent notice on its page saying so. It is not a quality gate
 * and it says nothing about the risk.
 */
export const CONFIRMED_VERIFICATIONS: readonly VerificationState[] = [
  'verified',
  'org-confirmed',
];

/**
 * How a surface may print the published risk, given what we could verify.
 *
 * The risk level is derived from the data *claimed* to be exposed. When nobody
 * confirmed the case — and above all when the organization denies it — printing
 * «Muy alto» in a red badge states as a fact something the register does not
 * know, and the red is read as the headline of the case. So:
 *
 *  - `confirmado`: somebody confirmed it, the risk is printed as the register
 *    publishes it, colour included;
 *  - `potencial`: nothing confirmed yet. The level is still true of the data
 *    denounced, so it is shown, but neutral and secondary to the state;
 *  - `oculto`: a denial, in a listing, a card or a social placa. There is no
 *    room there for the condition the level depends on, and a bare level beside
 *    a denial contradicts itself. The ficha carries it as secondary text.
 *
 * This never says the case is false, and it never changes the record: the level
 * stored in the register is the same in all three.
 */
export type RiskDisplay = 'confirmado' | 'potencial' | 'oculto';

/** The surface asking: a dense list, or the full page of one case. */
export type RiskSurface = 'listado' | 'ficha';

export function riskDisplay(verification: VerificationState, surface: 'ficha'): Exclude<RiskDisplay, 'oculto'>;
export function riskDisplay(verification: VerificationState, surface: RiskSurface): RiskDisplay;
export function riskDisplay(
  verification: VerificationState,
  surface: RiskSurface,
): RiskDisplay {
  if (CONFIRMED_VERIFICATIONS.includes(verification)) return 'confirmado';
  if (verification === 'denied') {
    return surface === 'ficha' ? 'potencial' : 'oculto';
  }
  return 'potencial';
}

/**
 * Groups of verification states offered as a filter in the listings.
 *
 * Six states are too many for a filter, and two pairs of them answer the same
 * question for a reader: «Reportado, sin confirmar» and «No pudimos confirmar»
 * both mean nobody confirmed it, and «Verificado» and «Confirmado por la
 * organización» both mean somebody did. The grouping is only about the filter;
 * every chip, ficha and placa keeps printing the exact state.
 *
 * The values are the ones that travel in the URL, so they are Spanish and
 * stable: changing one breaks shared links.
 */
export type VerificationGroup =
  | 'confirmados'
  | 'en-verificacion'
  | 'sin-confirmar'
  | 'desmentidos';

export const VERIFICATION_GROUPS: readonly {
  readonly value: VerificationGroup;
  readonly label: string;
  readonly states: readonly VerificationState[];
}[] = [
  {
    value: 'confirmados',
    label: 'Confirmados o verificados',
    states: ['org-confirmed', 'verified'],
  },
  { value: 'en-verificacion', label: 'En verificación', states: ['in-review'] },
  {
    value: 'sin-confirmar',
    label: 'Sin confirmar',
    states: ['reported', 'unconfirmed'],
  },
  { value: 'desmentidos', label: 'Desmentidos', states: ['denied'] },
];

/** The group a state belongs to. Every state belongs to exactly one. */
export function verificationGroupOf(
  state: VerificationState,
): VerificationGroup {
  const group = VERIFICATION_GROUPS.find((candidate) =>
    candidate.states.includes(state),
  );
  // Unreachable while the groups cover the union; a new state must be placed
  // deliberately rather than quietly filtered into nothing.
  if (!group) throw new Error(`Estado de verificación sin grupo: ${state}`);
  return group.value;
}

/** Whether a value read from a URL or a form is one of the groups. */
export function isVerificationGroup(
  value: string,
): value is VerificationGroup {
  return VERIFICATION_GROUPS.some((group) => group.value === value);
}

/** Fixed display order for verification, from most to least confirmed. */
export const VERIFICATION_ORDER: readonly VerificationState[] = [
  'org-confirmed',
  'verified',
  'in-review',
  'reported',
  'unconfirmed',
  'denied',
];

export const SECTOR_LABEL: Record<Sector, string> = {
  salud: 'Salud',
  finanzas: 'Finanzas',
  gobierno: 'Gobierno',
  comercio: 'Comercio',
  educacion: 'Educación',
  servicios: 'Servicios',
  otros: 'Otros',
};

/**
 * Spanish names of the exposed-data categories. Shown on the statistics and
 * methodology pages, where the rule that derives the risk is spelled out.
 */
export const CATEGORY_LABEL: Record<DataCategory, string> = {
  health: 'Datos de salud',
  'payment-card': 'Tarjeta de pago',
  'national-id': 'DNI',
  'tax-id': 'CUIL o CUIT',
  'bank-account': 'CBU o alias',
  password: 'Contraseña',
  address: 'Domicilio',
  phone: 'Teléfono',
  profile: 'Perfil de usuario',
  email: 'Correo',
};

/**
 * Data categories that force each risk level, most severe first. The published
 * risk of an incident is the first level whose categories it touches.
 */
export const RISK_RULES: readonly (readonly [
  RiskLevel,
  readonly DataCategory[],
])[] = [
  ['r4', ['health', 'payment-card']],
  ['r3', ['national-id', 'tax-id', 'bank-account', 'password']],
  ['r2', ['address', 'phone', 'profile']],
  ['r1', ['email']],
];

/**
 * Derive the risk level from the exposed data categories. Returns `null` for an
 * empty list instead of inventing a level: a record with no categories is a
 * data error, not a low-risk incident.
 */
export function deriveRisk(
  categories: readonly DataCategory[],
): RiskLevel | null {
  for (const [level, triggers] of RISK_RULES) {
    if (categories.some((category) => triggers.includes(category))) {
      return level;
    }
  }
  return null;
}
