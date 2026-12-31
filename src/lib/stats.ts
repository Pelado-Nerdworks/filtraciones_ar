/**
 * Aggregates for the home page.
 *
 * The rule that matters here: an incident is counted exactly once. Organizations
 * repeat across incidents and an incident can touch several data categories, so
 * every counter below is keyed by `incident.id` and deduplicated before it is
 * reduced to a number.
 */

import type { Incident } from '../types/incident.ts';
import { RISK_ORDER } from './taxonomy.ts';

/**
 * Year the time axis starts at by default, even if a year in between has no
 * case. It is a floor for the chart, not a filter: a published case older than
 * this extends the axis backwards instead of falling off it, which is what
 * {@link firstYearOf} computes. Every count the site shows is derived from the
 * register, so the axis has to cover whatever the register holds.
 */
export const FIRST_YEAR = 2022;

/**
 * Year the **active search** starts. From here to today the sources are swept
 * systematically, so the yearly counts are comparable between themselves.
 *
 * The register also holds older cases, reviewed one at a time: they stay
 * published, with their own page, and they are counted in every total. What
 * they are not is an even sample of their years, which is why the home chart
 * starts here and the copy about coverage says "la búsqueda activa arranca en
 * {@link SEARCH_START_YEAR}" instead of naming the oldest case as if the years
 * in between had been looked at the same way.
 */
export const SEARCH_START_YEAR = 2023;

export interface YearBucket {
  readonly year: number;
  /** Distinct incidents dated in that year. */
  readonly count: number;
}

export interface MonthBucket {
  /** `YYYY-MM`, so the keys sort as text. */
  readonly month: string;
  readonly year: number;
  /** 1 for January, 12 for December. */
  readonly monthIndex: number;
  /** Distinct incidents dated in that month. */
  readonly count: number;
}

export interface MonthYearGroup {
  readonly year: number;
  readonly months: readonly MonthBucket[];
  /** Distinct incidents dated in that year, inside the charted months. */
  readonly count: number;
}

export interface Coverage {
  readonly firstYear: number;
  readonly lastYear: number;
  /** Date of the oldest incident, `YYYY-MM-DD`, or `null` when empty. */
  readonly firstDate: string | null;
  /** Date of the most recent incident, `YYYY-MM-DD`, or `null` when empty. */
  readonly lastDate: string | null;
}

export interface HomeStats {
  /** Every published case, of either kind. The unit the listing shows. */
  readonly incidentCount: number;
  /**
   * Cases that exposed data. This, and never {@link incidentCount}, is the
   * figure behind the word «filtraciones».
   */
  readonly exposureCount: number;
  /** Cases published as an interruption, with no exposure on record. */
  readonly disruptionCount: number;
  readonly organizationCount: number;
  /** Organizations appearing in more than one incident. */
  readonly repeatOrganizationCount: number;
  /**
   * Sum of the reported lower bounds, over the exposures. `null` when no
   * incident reports a figure, so the interface can say "sin dato" rather than
   * show a misleading zero.
   */
  readonly peopleAffectedLowerBound: number | null;
  /** How many exposures contributed a figure to the sum above. */
  readonly peopleAffectedFrom: number;
  /** First year the register covers, so the copy never names a wrong year. */
  readonly firstYear: number;
}

/** Throw on duplicate ids: a silent duplicate would double-count. */
export function assertUniqueIds(incidents: readonly Incident[]): void {
  const seen = new Set<string>();
  for (const incident of incidents) {
    if (seen.has(incident.id)) {
      throw new Error(`Duplicate incident id: ${incident.id}`);
    }
    seen.add(incident.id);
  }
}

/**
 * Only the exposures. Everything that counts *filtraciones* — the headline
 * figure, the people figures, the categories of exposed data — goes through
 * here first, so an interruption published in the register can never be read
 * as a leak of somebody's data.
 */
export function onlyExposures(incidents: readonly Incident[]): Incident[] {
  return incidents.filter((incident) => incident.kind === 'exposure');
}

/** Remove repeated ids, keeping the first occurrence. */
export function uniqueById(incidents: readonly Incident[]): Incident[] {
  const byId = new Map<string, Incident>();
  for (const incident of incidents) {
    if (!byId.has(incident.id)) {
      byId.set(incident.id, incident);
    }
  }
  return [...byId.values()];
}

export function yearOf(incident: Incident): number {
  return Number.parseInt(incident.date.slice(0, 4), 10);
}

/**
 * First year the axis covers: {@link FIRST_YEAR}, or the year of the oldest
 * published case when the register reaches further back. Nothing is ever left
 * out of a yearly count, so the buckets always add up to the register.
 */
export function firstYearOf(incidents: readonly Incident[]): number {
  return Math.min(FIRST_YEAR, ...uniqueById(incidents).map(yearOf));
}

/**
 * One bucket per year from {@link firstYearOf} to `lastYear`, with no gaps, so
 * the chart keeps an even time axis even when a year has no incidents.
 */
export function countByYear(
  incidents: readonly Incident[],
  lastYear: number,
): YearBucket[] {
  const unique = uniqueById(incidents);
  const counts = new Map<number, number>();
  for (const incident of unique) {
    const year = yearOf(incident);
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  const buckets: YearBucket[] = [];
  for (let year = firstYearOf(unique); year <= lastYear; year += 1) {
    buckets.push({ year, count: counts.get(year) ?? 0 });
  }
  return buckets;
}

/**
 * One bucket per year from `startYear` to `lastYear`, with no gaps. Cases older
 * than `startYear` are left out of the buckets on purpose — {@link countBefore}
 * is how the page says how many they are, so nothing is quietly dropped.
 */
export function countByYearFrom(
  incidents: readonly Incident[],
  startYear: number,
  lastYear: number,
): YearBucket[] {
  if (startYear > lastYear) return [];
  const counts = new Map(
    countByYear(incidents, lastYear).map((bucket) => [bucket.year, bucket.count]),
  );
  return Array.from({ length: lastYear - startYear + 1 }, (_, index) => {
    const year = startYear + index;
    return { year, count: counts.get(year) ?? 0 };
  });
}

/** `YYYY-MM` of an incident. */
export function monthOf(incident: Incident): string {
  return incident.date.slice(0, 7);
}

/** Month the home chart starts at: January of {@link SEARCH_START_YEAR}. */
export const SEARCH_START_MONTH = `${SEARCH_START_YEAR}-01`;

/** `YYYY-MM` of the most recent incident, or `null` on an empty register. */
export function lastMonthOf(incidents: readonly Incident[]): string | null {
  const months = uniqueById(incidents).map(monthOf).sort();
  return months.length === 0 ? null : months[months.length - 1]!;
}

/** Step one month forward on a `YYYY-MM` key. */
function nextMonth(month: string): string {
  const year = Number.parseInt(month.slice(0, 4), 10);
  const index = Number.parseInt(month.slice(5, 7), 10);
  return index === 12
    ? `${year + 1}-01`
    : `${year}-${String(index + 1).padStart(2, '0')}`;
}

/**
 * One bucket per month from `startMonth` to `endMonth` inclusive, with no gaps,
 * so the time axis stays even when a month has no case. Cases older than
 * `startMonth` are left out on purpose — {@link countBefore} is how the page
 * says how many they are, so nothing is quietly dropped.
 */
export function countByMonthFrom(
  incidents: readonly Incident[],
  startMonth: string,
  endMonth: string,
): MonthBucket[] {
  if (startMonth > endMonth) return [];
  const counts = new Map<string, number>();
  for (const incident of uniqueById(incidents)) {
    const month = monthOf(incident);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  const buckets: MonthBucket[] = [];
  for (let month = startMonth; month <= endMonth; month = nextMonth(month)) {
    buckets.push({
      month,
      year: Number.parseInt(month.slice(0, 4), 10),
      monthIndex: Number.parseInt(month.slice(5, 7), 10),
      count: counts.get(month) ?? 0,
    });
  }
  return buckets;
}

/**
 * The same buckets grouped by year, in order, so the chart can draw one label
 * per year under its months and keep the year as the unit the listing filters
 * by. A partial year keeps only the months it has.
 */
export function groupMonthsByYear(
  buckets: readonly MonthBucket[],
): MonthYearGroup[] {
  const groups: MonthYearGroup[] = [];
  for (const bucket of buckets) {
    const current = groups[groups.length - 1];
    if (current && current.year === bucket.year) {
      (current.months as MonthBucket[]).push(bucket);
    } else {
      groups.push({ year: bucket.year, months: [bucket], count: 0 });
    }
  }
  return groups.map((group) => ({
    ...group,
    count: group.months.reduce((sum, month) => sum + month.count, 0),
  }));
}

/**
 * Integer ticks for the value axis, from the top down to zero, never more than
 * five. The scale is whole cases: half a leak is not a thing.
 */
export function axisTicks(max: number): number[] {
  const peak = Math.max(1, Math.ceil(max));
  const step = peak <= 4 ? 1 : Math.ceil(peak / 4);
  const top = Math.ceil(peak / step) * step;
  const ticks: number[] = [];
  for (let value = top; value >= 0; value -= step) ticks.push(value);
  return ticks;
}

/** Distinct incidents dated before `year`. */
export function countBefore(
  incidents: readonly Incident[],
  year: number,
): number {
  return uniqueById(incidents).filter((incident) => yearOf(incident) < year)
    .length;
}

export function coverageOf(incidents: readonly Incident[]): Coverage {
  const unique = uniqueById(incidents);
  if (unique.length === 0) {
    return {
      firstYear: FIRST_YEAR,
      lastYear: FIRST_YEAR,
      firstDate: null,
      lastDate: null,
    };
  }
  const dates = unique.map((incident) => incident.date).sort();
  const lastDate = dates[dates.length - 1]!;
  return {
    firstYear: firstYearOf(unique),
    firstDate: dates[0]!,
    lastYear: Number.parseInt(lastDate.slice(0, 4), 10),
    lastDate,
  };
}

export function homeStats(incidents: readonly Incident[]): HomeStats {
  const unique = uniqueById(incidents);
  const perOrganization = new Map<string, number>();
  for (const incident of unique) {
    const key = incident.organization;
    perOrganization.set(key, (perOrganization.get(key) ?? 0) + 1);
  }

  const exposures = onlyExposures(unique);
  const withFigure = exposures.filter((incident) => incident.peopleAffected !== null);
  const lowerBound = withFigure.reduce(
    (total, incident) => total + (incident.peopleAffected ?? 0),
    0,
  );

  return {
    incidentCount: unique.length,
    exposureCount: exposures.length,
    disruptionCount: unique.length - exposures.length,
    organizationCount: perOrganization.size,
    repeatOrganizationCount: [...perOrganization.values()].filter((n) => n > 1)
      .length,
    peopleAffectedLowerBound: withFigure.length === 0 ? null : lowerBound,
    peopleAffectedFrom: withFigure.length,
    firstYear: firstYearOf(unique),
  };
}

/** Available years, newest first, for the year filter. */
export function availableYears(incidents: readonly Incident[]): number[] {
  const years = new Set(uniqueById(incidents).map(yearOf));
  return [...years].sort((a, b) => b - a);
}

/** Newest first; ties broken by id so the order is stable between builds. */
export function sortByDateDesc(incidents: readonly Incident[]): Incident[] {
  return [...incidents].sort(
    (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
  );
}

export function sortByRiskDesc(incidents: readonly Incident[]): Incident[] {
  return [...incidents].sort(
    (a, b) =>
      RISK_ORDER[b.risk] - RISK_ORDER[a.risk] ||
      b.date.localeCompare(a.date) ||
      a.id.localeCompare(b.id),
  );
}

/**
 * Fold a query into a comparable form: lower case and without accents, so
 * "educacion" finds "Educación" and "contrasena" finds "contraseña".
 *
 * The listing search itself lives in `lib/data-search.ts`, which matches the
 * organization name and the kinds of exposed data with this same fold.
 */
export function foldForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}
