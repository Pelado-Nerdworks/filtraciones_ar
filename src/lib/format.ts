/**
 * Argentine Spanish formatting. Uses the platform `Intl`, with no remote data.
 */

const LOCALE = 'es-AR';

const LONG_DATE = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/**
 * Month abbreviations for the dense "21 dic 2026" form. `Intl`'s own short
 * style in es-AR renders "21 de dic de 2026", which is too long for a table
 * cell, so the parts are reassembled by hand.
 */
const SHORT_MONTH = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  timeZone: 'UTC',
});

const LONG_MONTH = new Intl.DateTimeFormat(LOCALE, {
  month: 'long',
  timeZone: 'UTC',
});

/**
 * Initials of the twelve months, in Spanish. Written out instead of derived
 * from `Intl` because two pairs share a first letter (marzo/mayo,
 * junio/julio) and the axis is read together with the year label, so what
 * matters is that the twelve letters are always the same twelve.
 */
const MONTH_INITIALS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'] as const;

/**
 * Parse a `YYYY-MM-DD` string as UTC midnight. Parsing it as local time would
 * shift the day backwards in Argentina (UTC-3) and print the wrong date.
 *
 * A full ISO instant is accepted too, so the snapshot stamp
 * (`2026-12-24T16:05:05+00:00`) can be printed with the same helpers: only its
 * calendar day in UTC is kept, which is the day the register was reviewed.
 */
function asUtcDate(isoDate: string): Date {
  return new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
}

/** "22 de diciembre de 2026" */
export function formatLongDate(isoDate: string): string {
  return LONG_DATE.format(asUtcDate(isoDate));
}

/** "22 dic 2026", for dense table cells. */
export function formatShortDate(isoDate: string): string {
  const date = asUtcDate(isoDate);
  const day = isoDate.slice(8, 10);
  const month = SHORT_MONTH.format(date).replace(/\.$/, '');
  return `${day} ${month} ${isoDate.slice(0, 4)}`;
}

/**
 * Month name of a `YYYY-MM` key: "junio de 2023". Used by the hidden table of
 * the home chart, where the month has to be read out in full.
 */
export function formatMonthName(month: string): string {
  const name = LONG_MONTH.format(asUtcDate(`${month}-01`));
  return `${name} de ${month.slice(0, 4)}`;
}

/**
 * Single letter for the month axis: "E" for enero, "D" for diciembre. With one
 * bar per month the axis has no room for more, and the year label underneath
 * says which year the letters belong to.
 */
export function formatMonthInitial(monthIndex: number): string {
  return MONTH_INITIALS[monthIndex - 1] ?? '';
}

/** Integer with Argentine thousand separators: "6.412". */
export function formatCount(value: number): string {
  return new Intl.NumberFormat(LOCALE).format(value);
}

/**
 * Compact figure for the KPI row: "1,2 M", "840 mil", "312".
 * Always an approximation, so callers render it behind a "~".
 */
export function formatApproxPeople(value: number): string {
  if (value >= 1_000_000) {
    return `${new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }).format(
      value / 1_000_000,
    )} M`;
  }
  if (value >= 10_000) {
    return `${new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 }).format(
      value / 1_000,
    )} mil`;
  }
  return formatCount(value);
}
