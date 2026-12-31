/**
 * What search engines are told about the site.
 *
 * Two files carry it: `public/robots.txt` (static, it never changes with the
 * data) and `/sitemap.xml` (generated from the published register at build
 * time). Both must speak about the apex domain and nothing else: a sitemap that
 * lists `www.` or `localhost` URLs is rejected by Search Console, and the site
 * redirects `www` to the apex anyway (see `infrastructure/prod/site_router.js`).
 *
 * The sitemap is derived, never typed by hand: adding a record to the snapshot
 * adds its ficha here, and removing one removes it. Nothing in this module
 * reads the clock, so two builds of the same commit emit the same bytes.
 */

import type { Incident } from '../types/incident.ts';
import { GUIDES, guidePath } from './guides.ts';

/** The only origin the public site is served from. */
export const SITE_ORIGIN = 'https://filtraciones.ar';

/**
 * The bare domain, as the footer and the social cards print it. Derived from
 * the origin so the two can never name different sites.
 */
export const SITE_DOMAIN = new URL(SITE_ORIGIN).host;

/**
 * Pages that exist regardless of the data, as the build emits them
 * (`build.format: 'directory'`, so every page is a directory with a trailing
 * slash). `/404` is deliberately absent: it is served *for* unknown URLs, it is
 * not a URL anybody should be sent to.
 */
export const STATIC_PATHS = ['/', '/metodologia/', '/estadisticas/', '/conectar/'] as const;

/**
 * The "¿Se filtraron tus datos?" guides, in the order the home page lists them.
 * They are derived from `lib/guides.ts`, like the pages themselves, so a guide
 * cannot exist without being in the sitemap or the other way round.
 */
export const GUIDE_PATHS: readonly string[] = GUIDES.map((guide) =>
  guidePath(guide.slug),
);

/** One entry of the sitemap. */
export interface SitemapEntry {
  /** Absolute URL, apex origin, trailing slash. */
  readonly loc: string;
  /** `YYYY-MM-DD`. The date of the content, never the date of the build. */
  readonly lastmod: string;
}

/** Path of the public detail page of one record. */
export function fichaPath(id: string): string {
  return `/filtracion/${id}/`;
}

/** Path of the public page of one disruption. */
export function interrupcionPath(id: string): string {
  return `/interrupcion/${id}/`;
}

/** The most recent case date, used as `lastmod` of the pages that list them. */
function newestDate(incidents: readonly Incident[]): string | null {
  const dates = incidents.map((incident) => incident.date).sort();
  return dates.length === 0 ? null : dates[dates.length - 1]!;
}

/**
 * Every public URL of the site, in a stable order: the fixed pages first, then
 * the guides, then the fichas, then the disruptions, each group newest case
 * first with the id breaking a tie, so the file only changes when the register
 * does.
 *
 * `lastmod` of a page about one case is the date of that case; `lastmod` of the
 * fixed pages and of the guides is the newest case date, because both list
 * cases and that is what changes them.
 *
 * The disruptions come in as a second list because that is how the register
 * hands them over (`exposuresOf` and `disruptionsOf` in `lib/register.ts`), and
 * because they live under a path of their own. They are checked against the
 * same id set: an id is unique across the whole register, not per kind.
 *
 * The second list is required, with no default: this module imports no data —
 * that is what keeps it testable with a register of two records — so a default
 * could only be the empty list, and a caller that forgot the argument would
 * publish a sitemap without a single `/interrupcion/` page and say nothing.
 *
 * Throws when two records share an id: a duplicated URL in a sitemap is a data
 * error, and the build must stop instead of publishing it.
 */
export function sitemapEntries(
  incidents: readonly Incident[],
  disruptions: readonly Incident[],
): SitemapEntry[] {
  const ids = new Set<string>();
  for (const record of [...incidents, ...disruptions]) {
    if (ids.has(record.id)) {
      throw new Error(`sitemap: duplicated incident id "${record.id}"`);
    }
    ids.add(record.id);
  }

  const listingLastmod = newestDate([...incidents, ...disruptions]) ?? '2026-01-01';

  const byDateDesc = (a: Incident, b: Incident): number =>
    a.date === b.date ? a.id.localeCompare(b.id) : b.date.localeCompare(a.date);

  const fichas = [...incidents].sort(byDateDesc).map((incident) => ({
    loc: `${SITE_ORIGIN}${fichaPath(incident.id)}`,
    lastmod: incident.date,
  }));

  const interrupciones = [...disruptions].sort(byDateDesc).map((record) => ({
    loc: `${SITE_ORIGIN}${interrupcionPath(record.id)}`,
    lastmod: record.date,
  }));

  return [
    ...STATIC_PATHS.map((path) => ({ loc: `${SITE_ORIGIN}${path}`, lastmod: listingLastmod })),
    ...GUIDE_PATHS.map((path) => ({ loc: `${SITE_ORIGIN}${path}`, lastmod: listingLastmod })),
    ...fichas,
    ...interrupciones,
  ];
}

/** XML-escape a URL. Our ids are slugs, but a sitemap must escape regardless. */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** The `sitemap.xml` document, as the endpoint serves it. */
export function renderSitemap(entries: readonly SitemapEntry[]): string {
  const urls = entries
    .map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${entry.lastmod}</lastmod>\n  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
