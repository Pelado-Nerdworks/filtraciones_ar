/**
 * The social preview card.
 *
 * X, WhatsApp and the rest only draw a picture when the page declares an
 * absolute `og:image` *and* the file behind it really ships. Both halves are
 * easy to break apart: a tag can be edited out of the layout, or the PNG can be
 * dropped from `public/` and the tag left pointing at a 404. Each half is
 * checked here, in the source and, once the site has been built, in `dist/`.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

/** Absolute URL of the card, as every page must publish it. */
const IMAGE_URL = 'https://filtraciones.ar/og.png';
const IMAGE_PATH = 'public/og.png';

const layout = readFileSync('src/layouts/BaseLayout.astro', 'utf8');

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
  it('declares og:image with the absolute URL of that file', () => {
    assert.ok(
      layout.includes("const ogImage = new URL('/og.png', Astro.site).href;"),
      'the card URL must be built from the configured site origin',
    );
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

  it('points every indexable page at the absolute image URL', () => {
    const pages = readdirSync('dist', { recursive: true, encoding: 'utf8' })
      .filter((entry) => entry.endsWith('.html'))
      .filter((entry) => entry !== '404.html');
    assert.ok(pages.length > 0, 'the build emitted no page');
    for (const page of pages) {
      const html = readFileSync(`dist/${page}`, 'utf8');
      assert.ok(
        html.includes(`<meta property="og:image" content="${IMAGE_URL}">`),
        `${page} has no absolute og:image`,
      );
      assert.ok(
        html.includes(`<meta name="twitter:image" content="${IMAGE_URL}">`),
        `${page} has no absolute twitter:image`,
      );
      assert.ok(
        html.includes('<meta name="twitter:card" content="summary_large_image">'),
        `${page} does not ask for the large card`,
      );
    }
  });

  it('leaves the not-found page out of it, as it does with the og tags', () => {
    const html = readFileSync('dist/404.html', 'utf8');
    assert.ok(!html.includes('og:image'));
    assert.ok(!html.includes('twitter:'));
  });
});
