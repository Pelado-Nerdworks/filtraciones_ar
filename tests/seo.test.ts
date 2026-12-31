/**
 * What the site tells search engines.
 *
 * The rules under test are the ones that are easy to get wrong and expensive to
 * notice: a sitemap that lists a page the build does not emit, a URL on the
 * `www` host the site redirects away from, the not-found page offered for
 * indexing, or a synthetic fixture leaking into the public URL list.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';

import { INCIDENTS } from '../src/data/incidents.ts';
import {
  GUIDE_PATHS,
  SITE_ORIGIN,
  STATIC_PATHS,
  fichaPath,
  renderSitemap,
  sitemapEntries,
} from '../src/lib/seo.ts';
import { SYNTHETIC_INCIDENTS } from './fixtures/synthetic-incidents.ts';

const robots = readFileSync('public/robots.txt', 'utf8');
// Only the exposures: what this file checks is the sitemap of the fichas and
// of the fixed pages. The `/interrupcion/` entries have their own checks in
// `disruptions.test.ts`, against the same function.
const entries = sitemapEntries(INCIDENTS, []);
const xml = renderSitemap(entries);
const locs = entries.map((entry) => entry.loc);

describe('robots.txt', () => {
  it('declares the sitemap with an absolute apex URL', () => {
    assert.ok(robots.includes('Sitemap: https://filtraciones.ar/sitemap.xml'));
  });

  it('lets every crawler read the whole site', () => {
    assert.match(robots, /^User-agent: \*$/m);
    assert.match(robots, /^Allow: \/$/m);
  });

  it('blocks nothing at all, stylesheets and images included', () => {
    const directives = robots
      .split('\n')
      .filter((line) => !line.trimStart().startsWith('#'))
      .filter((line) => /^disallow:/i.test(line.trim()));
    assert.deepEqual(directives, []);
  });

  it('never names another host', () => {
    const hosts = [...robots.matchAll(/https?:\/\/([^/\s]+)/g)].map((match) => match[1]);
    assert.deepEqual([...new Set(hosts)], ['filtraciones.ar']);
  });
});

describe('sitemap URLs', () => {
  it('lists the fixed pages, the guides and one ficha per published record', () => {
    const expected = [
      ...STATIC_PATHS.map((path) => `${SITE_ORIGIN}${path}`),
      ...GUIDE_PATHS.map((path) => `${SITE_ORIGIN}${path}`),
      ...INCIDENTS.map((incident) => `${SITE_ORIGIN}${fichaPath(incident.id)}`),
    ];
    assert.deepEqual([...locs].sort(), [...expected].sort());
    assert.equal(locs.length, STATIC_PATHS.length + GUIDE_PATHS.length + INCIDENTS.length);
  });

  it('lists one guide page per guide, under /guia/', () => {
    const guides = locs.filter((loc) => new URL(loc).pathname.startsWith('/guia/'));
    assert.equal(guides.length, GUIDE_PATHS.length);
    assert.equal(new Set(guides).size, guides.length);
    for (const path of GUIDE_PATHS) {
      assert.match(path, /^\/guia\/[a-z-]+\/$/);
      assert.ok(locs.includes(`${SITE_ORIGIN}${path}`), path);
    }
  });

  it('has no duplicates', () => {
    assert.equal(new Set(locs).size, locs.length);
  });

  it('only ever points at the apex origin, with a trailing slash', () => {
    for (const loc of locs) {
      assert.ok(loc.startsWith('https://filtraciones.ar/'), loc);
      assert.ok(loc.endsWith('/'), loc);
      assert.equal(new URL(loc).host, 'filtraciones.ar');
    }
  });

  it('excludes the not-found page and every internal route', () => {
    for (const path of ['/404', '/entrar', '/novedades', '/exportar', '/admin']) {
      assert.ok(
        !locs.some((loc) => new URL(loc).pathname.startsWith(path)),
        `${path} must not be in the sitemap`,
      );
    }
  });

  it('carries no synthetic fixture', () => {
    const syntheticIds = new Set(SYNTHETIC_INCIDENTS.map((incident) => incident.id));
    for (const loc of locs) {
      const id = new URL(loc).pathname.replace(/^\/filtracion\//, '').replace(/\/$/, '');
      assert.ok(!syntheticIds.has(id), `synthetic record in the sitemap: ${id}`);
    }
    assert.ok(INCIDENTS.every((incident) => incident.synthetic !== true));
  });

  it('refuses a register with a duplicated id instead of emitting it twice', () => {
    const twice = [INCIDENTS[0]!, INCIDENTS[0]!];
    assert.throws(() => sitemapEntries(twice, []), /duplicated incident id/);
  });

  it('is empty of fichas, but still valid, without records', () => {
    // The guides do not depend on the register: they stay, and each one says on
    // its own page that it has no published case yet.
    const bare = sitemapEntries([], []);
    assert.deepEqual(
      bare.map((entry) => entry.loc),
      [...STATIC_PATHS, ...GUIDE_PATHS].map((path) => `${SITE_ORIGIN}${path}`),
    );
  });
});

describe('sitemap lastmod', () => {
  it('dates every ficha with the date of its own case', () => {
    for (const incident of INCIDENTS) {
      const entry = entries.find((candidate) => candidate.loc.includes(`/${incident.id}/`));
      assert.equal(entry?.lastmod, incident.date);
    }
  });

  it('dates the listing pages with the most recent case', () => {
    const newest = [...INCIDENTS].map((incident) => incident.date).sort().at(-1);
    for (const path of [...STATIC_PATHS, ...GUIDE_PATHS]) {
      const entry = entries.find((candidate) => candidate.loc === `${SITE_ORIGIN}${path}`);
      assert.equal(entry?.lastmod, newest);
    }
  });

  it('uses plain ISO dates and never the build clock', () => {
    for (const entry of entries) assert.match(entry.lastmod, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(renderSitemap(sitemapEntries(INCIDENTS, [])), xml);
  });
});

describe('sitemap document', () => {
  it('is a sitemaps.org urlset with an XML declaration', () => {
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n'));
    assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(xml.trimEnd().endsWith('</urlset>'));
  });

  it('has one well-formed <url> per entry, with balanced tags', () => {
    const blocks = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)];
    assert.equal(blocks.length, entries.length);
    for (const [, body] of blocks) {
      assert.match(body!, /<loc>[^<]+<\/loc>/);
      assert.match(body!, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    }
    const opens = [...xml.matchAll(/<([a-z]+)(?:\s[^>]*)?>/g)].map((match) => match[1]);
    const closes = [...xml.matchAll(/<\/([a-z]+)>/g)].map((match) => match[1]);
    assert.deepEqual([...opens].sort(), [...closes].sort());
  });

  it('escapes anything XML would otherwise read as markup', () => {
    const escaped = renderSitemap([
      { loc: `${SITE_ORIGIN}/filtracion/a&b<c/`, lastmod: '2026-01-02' },
    ]);
    assert.ok(escaped.includes('<loc>https://filtraciones.ar/filtracion/a&amp;b&lt;c/</loc>'));
    assert.ok(!escaped.includes('a&b'));
  });
});
