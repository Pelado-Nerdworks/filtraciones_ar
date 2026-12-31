/**
 * Aggregates for the public statistics page.
 *
 * Same rule as `stats.ts`: an incident is counted exactly once, keyed by
 * `incident.id`, so an organization appearing in several incidents never
 * inflates a figure. Every function here deduplicates its input before
 * counting, and the three cuts that partition the register — sector, risk and
 * verification — each add up to the same total. A test asserts that.
 *
 * The one deliberate exception is {@link countByCategory}: an incident can
 * expose several categories of data, so those counts overlap and the page says
 * so instead of presenting a sum that would be larger than the register.
 */

import type {
  DataCategory,
  Incident,
  RiskLevel,
  Sector,
  VerificationState,
} from '../types/incident.ts';
import {
  CATEGORY_LABEL,
  RISK_ORDER,
  SECTOR_LABEL,
  VERIFICATION_ORDER,
} from './taxonomy.ts';
import { firstYearOf, onlyExposures, uniqueById, yearOf } from './stats.ts';

/** One row of any "count by something" cut. */
export interface Slice<K> {
  readonly key: K;
  /** Spanish label, ready to print. */
  readonly label: string;
  readonly count: number;
  /** Share of the register, 0–100, rounded to one decimal. */
  readonly share: number;
}

/**
 * Share of `total` as a percentage with one decimal. Returns 0 for an empty
 * register rather than `NaN`, so the page never prints "NaN %".
 */
export function share(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 1000) / 10;
}

function tally<K>(
  incidents: readonly Incident[],
  keyOf: (incident: Incident) => K,
): Map<K, number> {
  const counts = new Map<K, number>();
  for (const incident of uniqueById(incidents)) {
    const key = keyOf(incident);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/**
 * Sectors, busiest first. Ties are broken by the Spanish label so the order is
 * stable between builds. Sectors with no incidents are left out: an empty bar
 * says nothing and only makes the chart longer.
 */
export function countBySector(incidents: readonly Incident[]): Slice<Sector>[] {
  const total = uniqueById(incidents).length;
  const counts = tally(incidents, (incident) => incident.sector);
  return [...counts.entries()]
    .map(([key, count]) => ({
      key,
      label: SECTOR_LABEL[key],
      count,
      share: share(count, total),
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es-AR'));
}

/** Risk levels, worst first. Every level is listed, even at zero. */
export function countByRisk(incidents: readonly Incident[]): Slice<RiskLevel>[] {
  const total = uniqueById(incidents).length;
  const counts = tally(incidents, (incident) => incident.risk);
  const levels: RiskLevel[] = ['r4', 'r3', 'r2', 'r1'];
  return levels
    .sort((a, b) => RISK_ORDER[b] - RISK_ORDER[a])
    .map((key) => {
      const count = counts.get(key) ?? 0;
      return { key, label: key, count, share: share(count, total) };
    });
}

/**
 * Verification states in the fixed order of {@link VERIFICATION_ORDER}, from
 * most to least confirmed. Every state is listed, even at zero, because a
 * missing "Desmentido" row would read as if the register never had one.
 */
export function countByVerification(
  incidents: readonly Incident[],
): Slice<VerificationState>[] {
  const total = uniqueById(incidents).length;
  const counts = tally(incidents, (incident) => incident.verification);
  return VERIFICATION_ORDER.map((key) => {
    const count = counts.get(key) ?? 0;
    return { key, label: key, count, share: share(count, total) };
  });
}

/**
 * How many incidents exposed each category of data. These overlap: one incident
 * with DNI and domicile counts in both rows, so the column does not add up to
 * the register and must never be presented as if it did.
 *
 * Interruptions are left out of the share as well as of the counts: they
 * exposed nothing, so counting them in the denominator would make every
 * category look rarer than it is among the cases that did expose data.
 */
export function countByCategory(
  incidents: readonly Incident[],
): Slice<DataCategory>[] {
  const unique = onlyExposures(uniqueById(incidents));
  const total = unique.length;
  const counts = new Map<DataCategory, number>();
  for (const incident of unique) {
    // A category repeated inside one record must still count once.
    for (const category of new Set(incident.dataCategories)) {
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([key, count]) => ({
      key,
      label: CATEGORY_LABEL[key],
      count,
      share: share(count, total),
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es-AR'));
}

export interface RiskYear {
  readonly year: number;
  readonly total: number;
  /** Count per level; the four add up to {@link RiskYear.total}. */
  readonly byRisk: Record<RiskLevel, number>;
}

/**
 * Risk composition per year, with no gaps from {@link firstYearOf}, so the table
 * keeps an even time axis even if a year has no incidents.
 */
export function riskByYear(
  incidents: readonly Incident[],
  lastYear: number,
): RiskYear[] {
  const unique = uniqueById(incidents);
  const rows: RiskYear[] = [];
  for (let year = firstYearOf(unique); year <= lastYear; year += 1) {
    const ofYear = unique.filter((incident) => yearOf(incident) === year);
    rows.push({
      year,
      total: ofYear.length,
      byRisk: {
        r4: ofYear.filter((incident) => incident.risk === 'r4').length,
        r3: ofYear.filter((incident) => incident.risk === 'r3').length,
        r2: ofYear.filter((incident) => incident.risk === 'r2').length,
        r1: ofYear.filter((incident) => incident.risk === 'r1').length,
      },
    });
  }
  return rows;
}

export interface OrganizationCount {
  readonly organization: string;
  readonly count: number;
  /** Date of its most recent incident, `YYYY-MM-DD`. */
  readonly lastDate: string;
}

/**
 * Organizations with more than one incident, busiest first. This is the only
 * place where a name is singled out, so the ordering is fully determined:
 * count, then most recent date, then name.
 */
export function repeatOrganizations(
  incidents: readonly Incident[],
): OrganizationCount[] {
  const byOrganization = new Map<string, Incident[]>();
  for (const incident of uniqueById(incidents)) {
    const list = byOrganization.get(incident.organization) ?? [];
    list.push(incident);
    byOrganization.set(incident.organization, list);
  }
  return [...byOrganization.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([organization, list]) => ({
      organization,
      count: list.length,
      lastDate: list.map((incident) => incident.date).sort().at(-1)!,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.lastDate.localeCompare(a.lastDate) ||
        a.organization.localeCompare(b.organization, 'es-AR'),
    );
}

export interface PeopleFigures {
  /** Sum of the reported lower bounds. */
  readonly lowerBound: number;
  /** Exposures that reported a figure. */
  readonly withFigure: number;
  /** Exposures that did not. `withFigure + withoutFigure` is the exposures. */
  readonly withoutFigure: number;
  /** Largest single reported figure, or `null` when nobody reported one. */
  readonly largest: number | null;
}

/**
 * The people figures, kept deliberately separate from the counts: they are a
 * floor, not an estimate, and the page says so. Incidents without a figure are
 * reported as such instead of being treated as zero.
 */
export function peopleFigures(incidents: readonly Incident[]): PeopleFigures {
  // Over the exposures: an interruption has nobody's data out, so counting it
  // as a case "without a figure" would read as a leak whose scope we could not
  // establish.
  const unique = onlyExposures(uniqueById(incidents));
  const figures = unique
    .map((incident) => incident.peopleAffected)
    .filter((value): value is number => value !== null);
  return {
    lowerBound: figures.reduce((sum, value) => sum + value, 0),
    withFigure: figures.length,
    withoutFigure: unique.length - figures.length,
    largest: figures.length === 0 ? null : Math.max(...figures),
  };
}
