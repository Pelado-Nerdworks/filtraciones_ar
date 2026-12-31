/**
 * Domain types for the public register.
 *
 * A *report* (something somebody told us) and an *incident* (a record we publish)
 * are deliberately different things. Only incidents reach this public site; reports
 * stay in private triage and are not modelled here.
 *
 * Risk and verification are two independent axes and must never be collapsed:
 * a "muy alto" incident can still be "reportado" and we say so.
 */

/** Risk level, derived from the kinds of data exposed. Ordered, 4 is the worst. */
export type RiskLevel = 'r1' | 'r2' | 'r3' | 'r4';

/**
 * What kind of case the record is.
 *
 * An `exposure` is what the register is named after: data of real people left
 * where it should not be. A `disruption` is an attack that took a service down
 * without any exposure of personal data on record — it is published because
 * «qué pasó en esta empresa» is a question the public asks first, and silence
 * is a worse answer than a labelled page. What keeps the two from being read as
 * the same thing is the label: an interruption carries no data categories, so
 * nothing that counts *filtraciones* may count it.
 */
export type IncidentKind = 'exposure' | 'disruption';

/** How much we could actually confirm. Independent from {@link RiskLevel}. */
export type VerificationState =
  | 'verified' // primary source of our own
  | 'org-confirmed' // the organization acknowledged it
  | 'in-review' // enquiry sent, work in progress
  | 'reported' // not confirmed yet
  | 'unconfirmed' // we could not confirm it
  | 'denied'; // the organization denied it

/** Coarse sector of the affected organization. Kept generic on purpose. */
export type Sector =
  | 'salud'
  | 'finanzas'
  | 'gobierno'
  | 'comercio'
  | 'educacion'
  | 'servicios'
  | 'otros';

/** Categories of exposed data, used to derive the risk level. */
export type DataCategory =
  | 'health'
  | 'payment-card'
  | 'national-id' // DNI
  | 'tax-id' // CUIL / CUIT
  | 'bank-account' // CBU / alias
  | 'password'
  | 'address'
  | 'phone'
  | 'email'
  | 'profile';

/**
 * A public note or statement that documents an incident.
 *
 * It is always a link somebody can open: a piece of journalism or an official
 * communiqué. It is never a link to the leaked material itself, nor to a sample
 * of it — that rule is what keeps this register from helping spread the data.
 */
export interface IncidentSource {
  /** Outlet or organization that published it. */
  readonly outlet: string;
  readonly title: string;
  readonly url: string;
  /** Publication date, `YYYY-MM-DD`. Often later than the incident's own date. */
  readonly publishedOn: string;
}

/**
 * One published incident. `id` is the unit of counting: every aggregate in the
 * site counts an incident exactly once, even when an organization appears in
 * several incidents.
 */
export interface Incident {
  /** Stable slug. Unique across the register; duplicates are a data error. */
  readonly id: string;
  /**
   * Date of the case as the review established it, `YYYY-MM-DD`. It is not the
   * date of the note we cite: a source published weeks later keeps its own date
   * in {@link IncidentSource.publishedOn}.
   */
  readonly date: string;
  /** Organization label shown to the public. */
  readonly organization: string;
  readonly sector: Sector;
  /**
   * Exposure or interruption. Decided in the panel; this site never infers it
   * from an empty list of categories.
   */
  readonly kind: IncidentKind;
  /**
   * Short headline, for the heading, the listing, the table and the page
   * `<title>`. Written in the panel, where it is required to approve a case,
   * and length-checked again at build time; it never states anything the
   * record does not.
   */
  readonly headline: string;
  /**
   * The approved summary of the case as the review wrote it, in Argentine
   * Spanish. It is a full paragraph: the detail page prints it verbatim, and
   * nothing truncates it to fit a heading — that is what {@link headline} is
   * for.
   */
  readonly exposedSummary: string;
  /**
   * Categories of data the case exposed. Empty exactly when {@link kind} is
   * `disruption`: an interruption has nothing exposed to list.
   */
  readonly dataCategories: readonly DataCategory[];
  readonly risk: RiskLevel;
  readonly verification: VerificationState;
  /**
   * Public sources that document the case, oldest first. Every published
   * record carries at least one; an empty list means the review has not linked
   * a source yet and the page says so instead of inventing one.
   */
  readonly sources: readonly IncidentSource[];
  /**
   * Lower bound of people potentially affected, when a figure was reported.
   * `null` when no figure is available; it is never guessed.
   */
  readonly peopleAffected: number | null;
  /**
   * True only for the synthetic fixtures the tests use. A published record
   * never carries it, and a test checks that for every record on the site.
   */
  readonly synthetic?: boolean;
}
