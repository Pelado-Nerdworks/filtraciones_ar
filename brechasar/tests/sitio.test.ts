/**
 * Tests of the site's own URLs: that every path this app promises is a page it
 * actually renders, and that nothing links to a page that does not exist.
 *
 * The check runs against the sources, not against `dist/`, so `npm test` works
 * without a build. The finished build is checked too, by `npm run links`, which
 * resolves every href of every emitted page.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import {
  BRECHAS,
  INTERRUPCIONES,
  brechaPath,
  interrupcionPath,
} from '../src/lib/registro.ts';
import { GUIA_PATHS, SITE_ORIGIN, STATIC_PATHS, renderSitemap, sitemapEntries } from '../src/lib/seo.ts';
import { GUIAS, guiaPath } from '../src/lib/guias.ts';

const PAGINAS = 'src/pages';

/** Every page file, as a path relative to `src/pages`. */
function archivos(dir = PAGINAS, prefijo = ''): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const completo = join(dir, nombre);
    return statSync(completo).isDirectory()
      ? archivos(completo, `${prefijo}${nombre}/`)
      : [`${prefijo}${nombre}`];
  });
}

const PAGE_FILES = archivos();

/**
 * The URLs this app serves: one per static page, plus the dynamic routes
 * expanded with the register and the guides, which is exactly what the build
 * emits.
 */
const RUTAS = new Set<string>([
  ...PAGE_FILES.filter((archivo) => !archivo.includes('[') && archivo.endsWith('.astro'))
    .map((archivo) => '/' + archivo.replace(/(index)?\.astro$/, '').replace(/\/$/, '') + '/')
    .map((ruta) => ruta.replace(/\/\/+/g, '/')),
  ...PAGE_FILES.filter((archivo) => archivo.endsWith('.ts')).map((archivo) => '/' + archivo.slice(0, -3)),
  ...BRECHAS.map((brecha) => brechaPath(brecha)),
  ...INTERRUPCIONES.map((interrupcion) => interrupcionPath(interrupcion)),
  ...GUIAS.map((guia) => guiaPath(guia.slug)),
]);

/** Public files served as-is from `public/`. */
const PUBLICOS = new Set(readdirSync('public').map((nombre) => '/' + nombre));

describe('las rutas del sitio', () => {
  it('renderiza las páginas fijas que promete el sitemap', () => {
    for (const ruta of STATIC_PATHS) {
      assert.ok(RUTAS.has(ruta), `falta la página ${ruta}`);
    }
  });

  it('renderiza una ficha por caso del registro y una guía por dato', () => {
    for (const ruta of [
      ...BRECHAS.map(brechaPath),
      ...INTERRUPCIONES.map(interrupcionPath),
      ...GUIA_PATHS,
    ]) {
      assert.ok(RUTAS.has(ruta), `falta la página ${ruta}`);
    }
  });

  it('tiene 404, sitemap y feed', () => {
    assert.ok(RUTAS.has('/404/'));
    assert.ok(RUTAS.has('/sitemap.xml'));
    assert.ok(RUTAS.has('/rss.xml'));
    assert.ok(PUBLICOS.has('/robots.txt'));
    assert.ok(PUBLICOS.has('/site.webmanifest'));
    assert.ok(PUBLICOS.has('/registro.png'), 'falta la imagen de Open Graph');
  });
});

describe('el sitemap', () => {
  const entradas = sitemapEntries();

  it('lista cada página una sola vez', () => {
    const rutas = entradas.map((entrada) => entrada.path);
    assert.equal(new Set(rutas).size, rutas.length);
    assert.equal(
      rutas.length,
      STATIC_PATHS.length +
        GUIA_PATHS.length +
        BRECHAS.length +
        INTERRUPCIONES.length,
    );
  });

  it('no promete una URL que el sitio no sirve', () => {
    for (const { path } of entradas) {
      assert.ok(RUTAS.has(path), `el sitemap promete ${path}, que no existe`);
    }
  });

  it('se escribe bajo el dominio del sitio', () => {
    const xml = renderSitemap(entradas);
    for (const [, loc] of xml.matchAll(/<loc>([^<]*)<\/loc>/g)) {
      assert.ok(loc?.startsWith(`${SITE_ORIGIN}/`), loc);
    }
    assert.ok(readFileSync('public/robots.txt', 'utf8').includes(`${SITE_ORIGIN}/sitemap.xml`));
  });
});

describe('los enlaces internos del código', () => {
  /** Internal hrefs written literally in the pages and components. */
  function enlaces(dir: string): [archivo: string, href: string][] {
    return readdirSync(dir).flatMap((nombre) => {
      const completo = join(dir, nombre);
      if (statSync(completo).isDirectory()) return enlaces(completo);
      if (!/\.(astro|ts)$/.test(nombre)) return [];
      const texto = readFileSync(completo, 'utf8');
      return [...texto.matchAll(/href=["'](\/[^"'{}]*)["']/g)].map(
        (match) => [completo, match[1]!] as [string, string],
      );
    });
  }

  it('no enlaza ninguna página que no exista', () => {
    for (const [archivo, href] of [...enlaces(PAGINAS), ...enlaces('src/components')]) {
      const ruta = (href.split('#')[0] ?? '').split('?')[0] ?? '';
      if (ruta === '' || ruta === '/') continue;
      assert.ok(
        RUTAS.has(ruta) || PUBLICOS.has(ruta),
        `${archivo} enlaza ${href}, que no existe`,
      );
    }
  });
});
