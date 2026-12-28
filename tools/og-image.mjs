/**
 * Generates the social preview image (public/og.png, 1200x630).
 *
 * Run by hand when the brand or the tagline changes (`node tools/og-image.mjs`),
 * never during the build: the PNG is committed so the site stays a plain static
 * bundle and publishing it does not need `sharp`. The drawing is the isotype
 * from `public/isotipo.svg` and the words are the wordmark plus the site's own
 * tagline, with no figures: a number baked into an image ages badly and nothing
 * here is written twice by hand.
 *
 * `sharp` is not a dependency of this package: it arrives with Astro's own
 * image pipeline. If a future install drops it, `npx sharp-cli`-style one-offs
 * or a plain `npm i -D sharp` before running this script are enough — the site
 * build never imports it.
 */

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const target = resolve(here, '../public/og.png');

const isotipo = await readFile(resolve(here, '../public/isotipo.svg'), 'utf8');
/** The isotype's drawing, without its outer `svg` element and its a11y text. */
const strokes = isotipo
  .replace(/^[\s\S]*?<\/desc>/, '')
  .replace(/<\/svg>\s*$/, '')
  .trim();

/* Colours come from `src/styles/global.css`: --papel, --tinta, --archivo,
   --celeste, --linea, --suave. Nothing new is invented here. */
const PAPEL = '#f7f6f3';
const TINTA = '#15161a';
const ARCHIVO = '#17457a';
const CELESTE = '#4a8bc2';
const LINEA = '#e3e1dc';
const SUAVE = '#5b5f66';

/* The `--serif` stack of the site, minus the webfont it never loads. */
const SERIF = "Georgia, 'Liberation Serif', 'Times New Roman', serif";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${PAPEL}"/>
  <rect x="0" y="0" width="1200" height="12" fill="${CELESTE}"/>
  <g transform="translate(120 192) scale(4.7)">
    ${strokes}
  </g>
  <text x="352" y="302" font-family="${SERIF}" font-size="96" font-weight="700" fill="${TINTA}">filtraciones<tspan fill="${ARCHIVO}">.ar</tspan></text>
  <rect x="120" y="396" width="960" height="2" fill="${LINEA}"/>
  <text x="120" y="470" font-family="${SERIF}" font-size="42" fill="${ARCHIVO}">Registro público de filtraciones de datos en Argentina</text>
  <text x="120" y="534" font-family="${SERIF}" font-size="28" fill="${SUAVE}">Casos revisados, con sus fuentes públicas</text>
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(target);
console.log(`Imagen OG escrita en ${target}`);
