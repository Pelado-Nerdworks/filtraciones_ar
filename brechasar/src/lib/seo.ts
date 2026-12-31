/**
 * Brand, URLs and the sitemap of brechasar.com.
 *
 * Every path the site publishes is listed here once and the sitemap is built
 * from that list, so a page cannot ship without a URL in the sitemap and the
 * link checker (`tools/check-links.mjs`) can verify that every one of them
 * exists in `dist/`.
 */

import {
  BRECHAS,
  INTERRUPCIONES,
  brechaPath,
  interrupcionPath,
} from './registro.ts';
import { GUIAS, guiaPath } from './guias.ts';
import type { Incident } from './registro.ts';

export const SITE_ORIGIN = 'https://brechasar.com';
export const BRAND = 'brechasar.com';
export const TAGLINE =
  'Registro público de brechas de seguridad y exposición de datos personales en Argentina';

/** Title with the brand appended, the way the pages print it. */
export const conMarca = (titulo: string): string => `${titulo} · ${BRAND}`;

/** Pages that exist whatever the register holds. */
export const STATIC_PATHS = [
  '/',
  '/brechas/',
  '/guias/',
  '/conectar/',
  '/criterios/',
  '/estadisticas/',
] as const;

export const GUIA_PATHS: readonly string[] = GUIAS.map((guia) =>
  guiaPath(guia.slug),
);

export interface SitemapEntry {
  readonly path: string;
  /** `YYYY-MM-DD`, or `undefined` when there is nothing honest to claim. */
  readonly lastmod?: string;
}

/** Newest case date of the register, used as the lastmod of the listings. */
function ultimaFecha(casos: readonly Incident[]): string | undefined {
  return [...casos].map((caso) => caso.date).sort().at(-1);
}

/**
 * Every URL the site publishes.
 *
 * The interruptions come last and with a path of their own: they are not
 * breaches, so they are not in the listing — but they do have a page, and a
 * page without a URL in the sitemap is a page nobody finds. The lastmod of the
 * static pages looks at both lists, because the home page shows both.
 */
export function sitemapEntries(
  brechas: readonly Incident[] = BRECHAS,
  interrupciones: readonly Incident[] = INTERRUPCIONES,
): SitemapEntry[] {
  const lastmod = ultimaFecha([...brechas, ...interrupciones]);
  return [
    ...STATIC_PATHS.map((path) => ({ path, ...(lastmod ? { lastmod } : {}) })),
    ...GUIA_PATHS.map((path) => ({ path, ...(lastmod ? { lastmod } : {}) })),
    ...brechas.map((brecha) => ({
      path: brechaPath(brecha),
      lastmod: brecha.date,
    })),
    ...interrupciones.map((interrupcion) => ({
      path: interrupcionPath(interrupcion),
      lastmod: interrupcion.date,
    })),
  ];
}

export function renderSitemap(entries: readonly SitemapEntry[]): string {
  const urls = entries
    .map(({ path, lastmod }) =>
      [
        '  <url>',
        `    <loc>${SITE_ORIGIN}${path}</loc>`,
        ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
        '  </url>',
      ].join('\n'),
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
