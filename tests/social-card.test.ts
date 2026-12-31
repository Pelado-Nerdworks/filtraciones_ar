/**
 * The social preview card.
 *
 * X, WhatsApp and the rest only draw a picture when the page declares an
 * absolute `og:image` *and* the file behind it really ships. Both halves are
 * easy to break apart: a tag can be edited out of the layout, or the PNG can be
 * dropped from `public/` and the tag left pointing at a 404. Each half is
 * checked here, in the source and, once the site has been built, in `dist/`.
 *
 * Since the cards per ficha there are two pictures to keep honest: the brand
 * card, committed in `public/`, which every page without one of its own falls
 * back to; and the card the build draws for each record, whose name carries a
 * digest of its own content. For those the test checks three separate things:
 * the tag names the file the record's own data names, that file was emitted,
 * and it has ink on it — a build host with no serif font would still emit a
 * 1200x630 PNG, blank.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { sep } from 'node:path';

import { DISRUPTIONS, INCIDENTS } from '../src/data/incidents.ts';
import { cardForIncident, cardPath, type CardSite } from '../src/lib/og-card.ts';
import { SITE_THEME, cardLook } from '../src/lib/og-draw.ts';
import { SITE_DOMAIN, SITE_ORIGIN } from '../src/lib/seo.ts';

/** Absolute URL of the brand card, as every page without its own publishes it. */
const IMAGE_URL = 'https://filtraciones.ar/og.png';
const IMAGE_PATH = 'public/og.png';

const layout = readFileSync('src/layouts/BaseLayout.astro', 'utf8');

/**
 * The same `CardSite` the build uses. `src/lib/og-site.ts` cannot be imported
 * here — it reads the mark through Vite's `?raw`, which only resolves inside a
 * build — so it is rebuilt from the file on disk, and the directory it declares
 * is checked against this one below.
 */
const SITE: CardSite = {
  dir: '/og/filtracion',
  look: cardLook(SITE_THEME, readFileSync('public/isotipo.svg', 'utf8')),
};

/**
 * The cards of the interruptions, which keep the same look in a directory of
 * their own: their page is not a ficha, so it must not fall back to the brand
 * card either.
 */
const DISRUPTION_SITE: CardSite = { dir: '/og/interrupcion', look: SITE.look };

/** Every path `readdirSync` returns, with this platform's separator removed. */
function pagesUnder(dir: string): readonly string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((entry) => entry.split(sep).join('/'))
    .filter((entry) => entry.endsWith('.html'));
}

/** Width and height out of a PNG's IHDR chunk, without any image library. */
function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(bytes.subarray(0, 8).equals(signature), `${path} is not a PNG`);
  assert.equal(bytes.subarray(12, 16).toString('ascii'), 'IHDR', `${path} has no IHDR`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('the card image', () => {
  it('ships in public/ as a 1200x630 PNG', () => {
    assert.ok(existsSync(IMAGE_PATH), `${IMAGE_PATH} is missing`);
    assert.deepEqual(pngSize(IMAGE_PATH), { width: 1200, height: 630 });
  });

  it('can be regenerated from the repository', () => {
    assert.ok(existsSync('tools/og-image.mjs'));
    assert.ok(existsSync('public/isotipo.svg'));
  });
});

describe('the layout', () => {
  it('declares og:image with the absolute URL of the page card, or the brand one', () => {
    // Built from the configured origin, not from the request host: what that
    // produces is checked against the real HTML further down.
    assert.match(layout, /const ogImage = new URL\([\s\S]*?Astro\.site\)\.href;/);
    assert.match(layout, /<meta property="og:image" content=\{ogImage\} \/>/);
    assert.match(layout, /<meta property="og:image:width" content="1200" \/>/);
    assert.match(layout, /<meta property="og:image:height" content="630" \/>/);
  });

  it('asks X for the large card and gives it the same image', () => {
    assert.match(layout, /<meta name="twitter:card" content="summary_large_image" \/>/);
    assert.ok(!layout.includes('content="summary"'), 'the small card shows no picture');
    assert.match(layout, /<meta name="twitter:image" content=\{ogImage\} \/>/);
  });

  it('keeps the card inside the indexable-only block, next to the og tags', () => {
    const block = layout.match(/\{canonical !== null && \(\s*<>([\s\S]*?)<\/>\s*\)\}/);
    assert.ok(block, 'the og block was not found');
    for (const tag of ['og:image', 'twitter:image', 'twitter:card']) {
      assert.ok(block[1]!.includes(tag), `${tag} must only be emitted for indexable pages`);
    }
  });
});

/*
 * The built site. `npm test` runs before `npm run build` in CI, so these only
 * run once a build is on disk; locally, after `npm run build`, they are the
 * check that matters: they read the HTML a browser would get.
 */
const built = existsSync('dist/index.html');

describe('the built site', { skip: built ? false : 'run npm run build first' }, () => {
  it('ships the image at /og.png, 1200x630', () => {
    assert.ok(existsSync('dist/og.png'), 'dist/og.png is missing');
    assert.deepEqual(pngSize('dist/og.png'), { width: 1200, height: 630 });
  });

  it('points every indexable page at an absolute image URL', () => {
    const pages = pagesUnder('dist').filter((entry) => entry !== '404.html');
    assert.ok(pages.length > 0, 'the build emitted no page');
    for (const page of pages) {
      const html = readFileSync(`dist/${page}`, 'utf8');
      const image = html.match(/<meta property="og:image" content="([^"]+)">/);
      assert.ok(image, `${page} has no og:image`);
      assert.ok(image[1]!.startsWith(`${SITE_ORIGIN}/`), `${page}: ${image[1]}`);
      assert.ok(
        html.includes(`<meta name="twitter:image" content="${image[1]}">`),
        `${page} shows X a different picture`,
      );
      assert.ok(
        html.includes('<meta name="twitter:card" content="summary_large_image">'),
        `${page} does not ask for the large card`,
      );
      assert.ok(
        existsSync(`dist/${image[1]!.slice(SITE_ORIGIN.length)}`),
        `${page} points at a file the build did not emit: ${image[1]}`,
      );
    }
  });

  it('gives every page that is not a ficha the brand card', () => {
    const pages = pagesUnder('dist').filter(
      (entry) =>
        entry !== '404.html' &&
        !entry.startsWith('filtracion/') &&
        !entry.startsWith('interrupcion/'),
    );
    assert.ok(pages.length > 0);
    for (const page of pages) {
      const html = readFileSync(`dist/${page}`, 'utf8');
      assert.ok(
        html.includes(`<meta property="og:image" content="${IMAGE_URL}">`),
        `${page} should fall back to the brand card`,
      );
    }
  });

  it('gives every ficha the card its own record names', () => {
    for (const incident of INCIDENTS) {
      const html = readFileSync(`dist/filtracion/${incident.id}/index.html`, 'utf8');
      const expected = cardPath(incident.id, cardForIncident(incident, SITE_DOMAIN), SITE);
      assert.ok(
        html.includes(`<meta property="og:image" content="${SITE_ORIGIN}${expected}">`),
        `${incident.id} does not point at ${expected}`,
      );
      assert.deepEqual(pngSize(`dist${expected}`), { width: 1200, height: 630 });
    }
  });

  it('gives every interruption its own card, from its own directory', () => {
    for (const disruption of DISRUPTIONS) {
      const html = readFileSync(`dist/interrupcion/${disruption.id}/index.html`, 'utf8');
      const expected = cardPath(
        disruption.id,
        cardForIncident(disruption, SITE_DOMAIN),
        DISRUPTION_SITE,
      );
      assert.ok(
        html.includes(`<meta property="og:image" content="${SITE_ORIGIN}${expected}">`),
        `${disruption.id} does not point at ${expected}`,
      );
      assert.deepEqual(pngSize(`dist${expected}`), { width: 1200, height: 630 });
    }
  });

  it('draws ink on every card, not an empty sheet', async () => {
    // With no serif font on the build host the renderer still emits a correct
    // 1200x630 PNG with nothing written on it. The darkest pixel of a card is
    // the heading, near --tinta (#15161a); paper alone never gets there.
    const { default: sharp } = await import('sharp');
    for (const incident of INCIDENTS) {
      const path = `dist${cardPath(incident.id, cardForIncident(incident, SITE_DOMAIN), SITE)}`;
      const { channels } = await sharp(path).stats();
      // The colour channels only: an opaque card has an alpha channel whose
      // minimum is 255, which would hide a blank sheet.
      const darkest = Math.max(...channels.slice(0, 3).map((channel) => channel.min));
      assert.ok(darkest < 60, `${incident.id} looks blank: darkest pixel ${darkest}`);
    }
  });

  it('leaves the not-found page out of it, as it does with the og tags', () => {
    const html = readFileSync('dist/404.html', 'utf8');
    assert.ok(!html.includes('og:image'));
    assert.ok(!html.includes('twitter:'));
  });
});
