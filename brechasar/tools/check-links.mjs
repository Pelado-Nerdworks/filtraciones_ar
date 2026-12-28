/**
 * Broken-link check over a finished build.
 *
 * Run it after `npm run build`:
 *
 *     node tools/check-links.mjs
 *
 * It walks every HTML file in `dist/`, collects the `href` and `src` of the
 * document, and resolves each one the way a static host would:
 *
 *  - an internal path must exist as a file, as `path/index.html`, or as
 *    `path.html` (the build emits directory-style URLs);
 *  - a fragment must match an `id` in the page it points at, in the same
 *    document or in another one;
 *  - external links are listed, not fetched: the build must not depend on a
 *    network call, and a check that hits the internet is not reproducible.
 *
 * Exits non-zero when something does not resolve, so it can gate a release.
 *
 * Taken from the root app's `tools/check-links.mjs`, with the origin changed to
 * brechasar.com. It is a copy on purpose: this app has to be buildable and
 * checkable on its own, since the design code may be handed back to brechas.es.
 */

import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const DIST = path.resolve(process.cwd(), 'dist');

/** Every `.html` file under `dist/`, as paths relative to it. */
async function htmlFiles(dir = DIST) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(full)));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const ATTRIBUTE = /\s(?:href|src)\s*=\s*"([^"]*)"/g;
const ID = /\sid\s*=\s*"([^"]*)"/g;

function matchAll(html, pattern) {
  return [...html.matchAll(pattern)].map((match) => match[1]);
}

/** Resolve an internal path to the file a static host would serve. */
function resolveInternal(pathname) {
  const clean = decodeURIComponent(pathname).replace(/\/+$/, '');
  const base = path.join(DIST, clean === '' ? '/' : clean);
  for (const candidate of [
    path.join(base, 'index.html'),
    `${base}.html`,
    base,
  ]) {
    if (existsSync(candidate) && !candidate.endsWith(path.sep)) return candidate;
  }
  return null;
}

const files = await htmlFiles();
const idsByFile = new Map();
const problems = [];
const external = new Set();
let checked = 0;

for (const file of files) {
  idsByFile.set(file, new Set(matchAll(await readFile(file, 'utf8'), ID)));
}

for (const file of files) {
  const html = await readFile(file, 'utf8');
  const where = path.relative(DIST, file);
  const selfPath = `/${where.replace(/index\.html$/, '').replace(/\/$/, '')}`;

  for (const raw of matchAll(html, ATTRIBUTE)) {
    const value = raw.trim();
    if (value === '' || value.startsWith('data:') || value.startsWith('mailto:')) {
      continue;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
      external.add(value);
      continue;
    }

    checked += 1;
    const [target, fragment] = value.split('#');
    // A query string selects content, never a file: the host resolves the path.
    const withoutQuery = (target ?? '').split('?')[0] ?? '';
    const pathname = withoutQuery === '' ? selfPath : withoutQuery;

    if (!pathname.startsWith('/')) {
      problems.push(`${where}: relative link not resolved: ${value}`);
      continue;
    }

    const resolved = resolveInternal(pathname);
    if (resolved === null) {
      problems.push(`${where}: target does not exist: ${value}`);
      continue;
    }

    if (fragment !== undefined && fragment !== '') {
      const ids = idsByFile.get(resolved);
      if (ids === undefined) {
        // A fragment on a non-HTML asset: nothing to resolve it against.
        problems.push(`${where}: fragment on a non-page target: ${value}`);
      } else if (!ids.has(decodeURIComponent(fragment))) {
        problems.push(`${where}: no element with id="${fragment}" in ${value}`);
      }
    }
  }
}

// The sitemap is the one file that promises URLs to a crawler, so its promises
// are resolved against the build too: every `<loc>` must be a page a host can
// actually serve from `dist/`, under the apex origin and nothing else.
const SITEMAP = path.join(DIST, 'sitemap.xml');
let sitemapUrls = 0;
if (!existsSync(SITEMAP)) {
  problems.push('sitemap.xml: missing from the build');
} else {
  const xml = await readFile(SITEMAP, 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1]);
  sitemapUrls = locs.length;
  if (locs.length === 0) problems.push('sitemap.xml: no <loc> entries');
  for (const loc of locs) {
    if (!loc.startsWith('https://brechasar.com/')) {
      problems.push(`sitemap.xml: not an apex URL: ${loc}`);
      continue;
    }
    const { pathname } = new URL(loc);
    if (resolveInternal(pathname) === null) {
      problems.push(`sitemap.xml: target does not exist in dist: ${loc}`);
    }
  }
  const robots = path.join(DIST, 'robots.txt');
  if (!existsSync(robots)) {
    problems.push('robots.txt: missing from the build');
  } else if (!(await readFile(robots, 'utf8')).includes('https://brechasar.com/sitemap.xml')) {
    problems.push('robots.txt: does not declare the absolute sitemap URL');
  }
}

console.log(`Pages: ${files.length}`);
console.log(`Sitemap URLs resolved against dist: ${sitemapUrls}`);
console.log(`Internal links and assets checked: ${checked}`);
console.log(`External links (not fetched): ${external.size}`);
for (const link of [...external].sort()) console.log(`  → ${link}`);

if (problems.length > 0) {
  console.error(`\nBroken links: ${problems.length}`);
  for (const problem of problems) console.error(`  ✗ ${problem}`);
  process.exitCode = 1;
} else {
  console.log('\nNo broken links.');
}
