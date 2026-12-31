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

/** The most recent case date, used as `lastmod` of the pages that list them. */
function newestDate(incidents: readonly Incident[]): string | null {
  const dates = incidents.map((incident) => incident.date).sort();
  return dates.length === 0 ? null : dates[dates.length - 1]!;
}

/**
 * Every public URL of the site, in a stable order: the fixed pages first, then
 * the guides, then the fichas newest case first and the id breaking a tie, so
 * the file only changes when the register does.
 *
 * `lastmod` of a ficha is the date of its own case; `lastmod` of the fixed
 * pages and of the guides is the newest case date, because both list cases and
 * that is what changes them.
 *
 * Throws when two records share an id: a duplicated URL in a sitemap is a data
 * error, and the build must stop instead of publishing it.
 */
export function sitemapEntries(incidents: readonly Incident[]): SitemapEntry[] {
  const ids = new Set<string>();
  for (const incident of incidents) {
    if (ids.has(incident.id)) {
      throw new Error(`sitemap: duplicated incident id "${incident.id}"`);
    }
    ids.add(incident.id);
  }

  const listingLastmod = newestDate(incidents) ?? '2026-01-01';

  const fichas = [...incidents]
    .sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : b.date.localeCompare(a.date)))
    .map((incident) => ({
      loc: `${SITE_ORIGIN}${fichaPath(incident.id)}`,
      lastmod: incident.date,
    }));

  return [
    ...STATIC_PATHS.map((path) => ({ loc: `${SITE_ORIGIN}${path}`, lastmod: listingLastmod })),
    ...GUIDE_PATHS.map((path) => ({ loc: `${SITE_ORIGIN}${path}`, lastmod: listingLastmod })),
    ...fichas,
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
