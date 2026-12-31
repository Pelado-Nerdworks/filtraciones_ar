/**
 * Draws a social card as an SVG document, 1200x630, with a site's own palette
 * and serif stack. Turning that SVG into a PNG is the endpoint's job; keeping
 * the drawing here means the layout can be checked without a raster library.
 *
 * The layout is shared and the colours are not: `brechasar.com` reads this same
 * module through `tools/sync-data.mjs` and draws its cards with its own theme,
 * so the two sites keep one set of measurements and one set of wrapping rules
 * without either of them wearing the other's brand.
 *
 * Text is measured rather than guessed, against the advance widths of the
 * Times-metric faces — Liberation Serif, Nimbus Roman, Times New Roman — which
 * is why the stack asks for one of those first. Georgia is a wider design and
 * is kept only as a last resort: a machine with Georgia and no Times face would
 * draw everything a few per cent wider than measured, so every box is given
 * slack for it rather than fitted to the millimetre.
 *
 * The measurement decides where to break; the renderer still does the real
 * layout.
 */

import { createHash } from 'node:crypto';

import { OG_DIGEST_LENGTH, OG_HEIGHT, OG_WIDTH, type OgCard } from './og-card.ts';

/**
 * What a site looks like on a card. Colours only, plus where its mark sits:
 * every measurement of the layout is shared and lives below.
 */
export interface CardTheme {
  /** Background of the sheet. */
  readonly paper: string;
  /** The heading. */
  readonly ink: string;
  /** The organization above it and the domain at the foot. */
  readonly accent: string;
  /** The band along the top edge. */
  readonly band: string;
  /** The rule above the foot and the outline of the chips. */
  readonly line: string;
  /** The date and sector line. */
  readonly quiet: string;
  /** Font stack, as a `font-family` value. */
  readonly font: string;
  /** How the mark is drawn next to the domain. */
  readonly mark: {
    /** Scale applied to the drawing's own units. */
    readonly scale: number;
    /** How far left of the domain the drawing starts, in pixels. */
    readonly offsetX: number;
    /** Attributes the group needs when the file keeps them on its `svg` tag. */
    readonly attrs?: string;
  };
}

/**
 * The theme of filtraciones.ar: the colours of `src/styles/global.css`
 * (--papel, --tinta, --archivo, --celeste, --linea, --suave) and its `--serif`
 * stack minus the webfont a build host never loads. Nothing new is invented
 * here.
 */
export const SITE_THEME: CardTheme = {
  paper: '#f7f6f3',
  ink: '#15161a',
  accent: '#17457a',
  band: '#4a8bc2',
  line: '#e3e1dc',
  quiet: '#5b5f66',
  font: "'Liberation Serif', 'Nimbus Roman', 'Times New Roman', Georgia, serif",
  mark: { scale: 1.6, offsetX: 64 },
};

const PAD = 120;
/** Usable width inside the margins. */
const INNER = OG_WIDTH - 2 * PAD;

/**
 * Advance width per character, in thousandths of the font size, for the
 * Times-metric faces this card renders with. Anything missing from the table
 * falls back to 500, the width of a digit, which is the middle of the range.
 */
const WIDTHS: Readonly<Record<string, number>> = {
  ' ': 250,
  a: 444, b: 500, c: 444, d: 500, e: 444, f: 333, g: 500, h: 500, i: 278,
  j: 278, k: 500, l: 278, m: 778, n: 500, o: 500, p: 500, q: 500, r: 333,
  s: 389, t: 278, u: 500, v: 500, w: 722, x: 500, y: 500, z: 444,
  A: 722, B: 667, C: 667, D: 722, E: 611, F: 556, G: 722, H: 722, I: 333,
  J: 389, K: 722, L: 611, M: 889, N: 722, O: 722, P: 556, Q: 722, R: 667,
  S: 556, T: 611, U: 722, V: 722, W: 944, X: 722, Y: 722, Z: 611,
  '.': 250, ',': 250, ':': 278, ';': 278, '-': 333, '–': 500, '—': 1000,
  '(': 333, ')': 333, '«': 500, '»': 500, '“': 444, '”': 444, '‘': 333,
  '’': 333, "'": 333, '"': 408, '/': 278, '!': 333, '?': 444, '·': 250,
  '%': 833, '+': 564, '&': 778, '°': 400, '¿': 444, '¡': 333,
};

/** Accents do not change a letter's advance width in these faces. */
function base(character: string): string {
  return character.normalize('NFD').replace(/\p{Mn}/gu, '') || character;
}

/** Width of `text` at `size`, in pixels. Bold runs about 5% wider. */
export function textWidth(text: string, size: number, bold = false): number {
  let units = 0;
  for (const character of text) {
    units += WIDTHS[base(character)] ?? WIDTHS[character] ?? 500;
  }
  return (units / 1000) * size * (bold ? 1.05 : 1);
}

/** Cut `text` to `width` pixels, on a word boundary when one is close enough. */
export function cut(text: string, size: number, width: number, bold = false): string {
  if (textWidth(text, size, bold) <= width) return text;
  const ellipsis = textWidth('…', size, bold);
  let head = '';
  for (const character of text) {
    if (textWidth(head + character, size, bold) + ellipsis > width) break;
    head += character;
  }
  const space = head.lastIndexOf(' ');
  // Only break at the word if that keeps most of the line; otherwise a long
  // word would leave the line half empty.
  if (space > 0 && textWidth(head.slice(0, space), size, bold) >= width * 0.6) {
    head = head.slice(0, space);
  }
  return `${head.replace(/[\s,;:.\-–—]+$/, '')}…`;
}

/**
 * Break `text` into lines no wider than `width`, at most `maxLines` of them.
 * The last line is cut with an ellipsis if the text runs past it.
 */
export function wrap(
  text: string,
  size: number,
  width: number,
  maxLines: number,
  bold = false,
): readonly string[] {
  // A single word wider than the box cannot be broken at a space, so it is cut
  // here: left whole it would be drawn running off the sheet, and only the last
  // line of the loop below gets an ellipsis.
  const words = text
    .split(' ')
    .filter((word) => word !== '')
    .map((word) => cut(word, size, width, bold));
  const lines: string[] = [];
  let current = '';
  for (let index = 0; index < words.length; index += 1) {
    const candidate = current === '' ? words[index]! : `${current} ${words[index]}`;
    if (textWidth(candidate, size, bold) <= width) {
      current = candidate;
      continue;
    }
    if (current !== '') lines.push(current);
    current = words[index]!;
    if (lines.length === maxLines - 1) {
      // Everything left has to fit on the last line, cut if need be.
      return [...lines, cut(words.slice(index).join(' '), size, width, bold)];
    }
  }
  if (current !== '') lines.push(current);
  return lines.length === 0 ? [''] : lines;
}

/** Escape the five characters that cannot appear as text inside XML. */
function xml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * The heading, at the largest of the candidate sizes that fits the box without
 * losing a word. Only if none of them does — a headline of 90 characters with
 * no spaces, say — is the smallest size cut with an ellipsis.
 */
function heading(title: string): { size: number; lines: readonly string[] } {
  const room = 232;
  for (const size of [76, 68, 60, 54, 48]) {
    const lines = wrap(title, size, INNER, 3, true);
    const fits = Math.round(size * 1.2) * lines.length <= room;
    if (fits && !lines.some((line) => line.endsWith('…'))) return { size, lines };
  }
  return { size: 48, lines: wrap(title, 48, INNER, 3, true) };
}

/**
 * The mark's strokes, without its own `svg` element, its accessible text and
 * any stylesheet, ready to be pasted inside a group. The same drawing the
 * header shows.
 *
 * The stylesheet goes because a card is one fixed picture on a light sheet: a
 * `prefers-color-scheme` rule inside the file would be read by the rasteriser
 * with no page around it, and whichever branch it picked would not be a
 * decision anybody made. A file that paints itself through classes hands its
 * colours to the theme instead.
 */
export function isotypeStrokes(isotipoSvg: string): string {
  return isotipoSvg
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/<title[\s\S]*?<\/title>/g, '')
    .replace(/<desc[\s\S]*?<\/desc>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .trim();
}

/** The card as an SVG document. */
export function drawCard(
  card: OgCard,
  isotipoSvg: string,
  theme: CardTheme = SITE_THEME,
): string {
  const { paper: PAPEL, ink: TINTA, accent: ARCHIVO, band: CELESTE, line: LINEA, quiet: SUAVE, font: SERIF } = theme;
  const strokes = isotypeStrokes(isotipoSvg);
  const parts: string[] = [
    `<rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="${PAPEL}"/>`,
    `<rect x="0" y="0" width="${OG_WIDTH}" height="12" fill="${CELESTE}"/>`,
  ];

  /* The organization, above the heading, in the blue the site uses for links
     and for the register's own voice. */
  parts.push(
    `<text x="${PAD}" y="118" font-family="${SERIF}" font-size="34" font-weight="700"` +
      ` fill="${ARCHIVO}">${xml(cut(card.kicker, 34, INNER, true))}</text>`,
  );

  const { size, lines } = heading(card.title);
  let y = 118 + 74;
  for (const line of lines) {
    parts.push(
      `<text x="${PAD}" y="${y}" font-family="${SERIF}" font-size="${size}"` +
        ` font-weight="700" fill="${TINTA}">${xml(line)}</text>`,
    );
    y += Math.round(size * 1.2);
  }

  /* The quiet line follows the heading, as it does on the ficha. The rule and
     everything under it stay at fixed heights, so the foot of the card keeps
     the same shape whether the heading took one line or three. */
  parts.push(
    `<text x="${PAD}" y="${y + 20}" font-family="${SERIF}" font-size="30"` +
      ` fill="${SUAVE}">${xml(cut(card.sub, 30, INNER))}</text>`,
    `<rect x="${PAD}" y="520" width="${INNER}" height="2" fill="${LINEA}"/>`,
  );

  /* The mark and the domain, bottom right, as the footer of the page has them.
     How big the drawing comes out and how far it sits from the text is the
     theme's business: the two sites' marks have different viewBoxes. */
  const brandWidth = textWidth(card.brand, 30, true);
  const brandX = OG_WIDTH - PAD - brandWidth;
  /* Where the chips have to stop: the mark starts at `brandX - offsetX`, and a
     chip that ran past it would be drawn over the brand. */
  const chipLimit = Math.round(brandX - theme.mark.offsetX) - 24;

  /* Chips along the bottom left. Drawn, not typed: the label decides the
     width of its own box. */
  let x = PAD;
  for (const chip of card.chips.slice(0, 3)) {
    const label = cut(chip, 26, 420);
    // Measured wide: a host without a Times-metric face draws a few per cent
    // past the table, and the box has to hold the text either way.
    const width = Math.round(textWidth(label, 26) * 1.08) + 40;
    if (x + width > chipLimit) break;
    parts.push(
      `<rect x="${x}" y="${OG_HEIGHT - 110}" width="${width}" height="52" rx="10"` +
        ` fill="${PAPEL}" stroke="${LINEA}" stroke-width="2"/>`,
      `<text x="${x + 20}" y="${OG_HEIGHT - 75}" font-family="${SERIF}" font-size="26"` +
        ` fill="${TINTA}">${xml(label)}</text>`,
    );
    x += width + 14;
  }

  parts.push(
    `<g transform="translate(${Math.round(brandX - theme.mark.offsetX)} ${OG_HEIGHT - 112})` +
      ` scale(${theme.mark.scale})"${theme.mark.attrs ? ` ${theme.mark.attrs}` : ''}>${strokes}</g>`,
    `<text x="${Math.round(brandX)}" y="${OG_HEIGHT - 75}" font-family="${SERIF}"` +
      ` font-size="30" font-weight="700" fill="${ARCHIVO}">${xml(card.brand)}</text>`,
  );

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}"` +
    ` viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">${parts.join('')}</svg>`
  );
}

/**
 * A card with a word of every kind on it, used only to take the fingerprint
 * below. It never reaches the site.
 */
const PROBE: OgCard = {
  kicker: 'Organizacion de prueba',
  title: 'Un titular de prueba, largo como para romper en varias lineas y medirse',
  sub: '1 de enero de 1970 · Sector',
  chips: ['Sin confirmar', 'Riesgo: Muy alto'],
  brand: 'ejemplo.test',
};

/**
 * Fingerprint of how this site draws, as ten hex characters: the SVG of a fixed
 * card under `theme` and `markSvg`. Any change to the palette, the font stack,
 * the mark, the measurements or the layout of `drawCard` moves it.
 *
 * It exists because the cards are served immutable for a year under a name that
 * carries a digest. Were that digest taken from the words alone, a card redrawn
 * with a new palette would keep its old URL and no reader would ever see it.
 * Folding this fingerprint into the name means a redrawn card is a new file.
 */
export function cardLook(theme: CardTheme, markSvg: string): string {
  return createHash('sha256')
    .update(drawCard(PROBE, markSvg, theme), 'utf8')
    .digest('hex')
    .slice(0, OG_DIGEST_LENGTH);
}
