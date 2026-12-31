/**
 * The per-ficha social card: what it says, what it is called, and how it is
 * drawn.
 *
 * The file name carries a digest of the card's own texts, and that is what
 * makes the whole scheme work: unchanged content keeps its path and is never
 * redrawn, changed content gets a new path so no network can show the old
 * picture, and every path is immutable, so the objects are cached for a year
 * and the CDN never needs an invalidation for them. If the digest stopped
 * following the content, all three would break quietly — the card would simply
 * be out of date — so it is checked here field by field.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import type { Incident } from '../src/types/incident.ts';
import {
  OG_DIGEST_LENGTH,
  OG_HEIGHT,
  OG_WIDTH,
  cardAlt,
  cardDigest,
  cardForIncident,
  cardPath,
  cleanText,
  type CardSite,
  type OgCard,
} from '../src/lib/og-card.ts';
import { SITE_THEME, cardLook, cut, drawCard, textWidth, wrap } from '../src/lib/og-draw.ts';
import { INCIDENTS } from '../src/data/incidents.ts';

const isotipo = readFileSync('public/isotipo.svg', 'utf8');

/**
 * The same `CardSite` the build uses. `src/lib/og-site.ts` reads the mark with
 * Vite's `?raw`, which only resolves inside a build, so it is rebuilt here from
 * the file on disk; the directory it declares is checked against this one.
 */
const SITE: CardSite = {
  dir: '/og/filtracion',
  look: cardLook(SITE_THEME, isotipo),
};

const BASE: OgCard = {
  kicker: 'Organización',
  title: 'Un titular de prueba',
  sub: '1 de enero de 2026 · Salud',
  chips: ['Confirmado', 'Riesgo: Alto'],
  brand: 'filtraciones.ar',
};

function incident(overrides: Partial<Incident> = {}): Incident {
  const first = INCIDENTS[0]!;
  return { ...first, ...overrides } as Incident;
}

describe('the text a card carries', () => {
  it('drops control characters and bidi marks', () => {
    // The headline is written in the panel by somebody reading the press, so
    // what reaches the drawing routine is cleaned instead of trusted.
    assert.equal(cleanText('Un\u0000 titular\u202e raro\u200b'), 'Un titular raro');
  });

  it('collapses the whitespace, so two spaces never change the file name', () => {
    assert.equal(cleanText('  Un   titular \n largo  '), 'Un titular largo');
  });

  it('keeps the accents and the eñe', () => {
    assert.equal(cleanText('Año de la filtración'), 'Año de la filtración');
  });
});

describe('the digest in the file name', () => {
  it('is ten hexadecimal characters', () => {
    const digest = cardDigest(BASE, SITE);
    assert.equal(digest.length, OG_DIGEST_LENGTH);
    assert.match(digest, /^[0-9a-f]+$/);
  });

  it('does not move when nothing the card says moves', () => {
    assert.equal(cardDigest(BASE, SITE), cardDigest({ ...BASE, chips: [...BASE.chips] }, SITE));
  });

  it('moves when any drawn field changes', () => {
    const variants: OgCard[] = [
      { ...BASE, kicker: 'Otra' },
      { ...BASE, title: 'Otro titular' },
      { ...BASE, sub: '2 de enero de 2026 · Salud' },
      { ...BASE, chips: ['Confirmado'] },
      { ...BASE, chips: ['Riesgo: Alto', 'Confirmado'] },
      { ...BASE, brand: 'brechasar.com' },
    ];
    const digests = new Set(variants.map((card) => cardDigest(card, SITE)));
    assert.equal(digests.size, variants.length, 'two different cards share a name');
    assert.ok(!digests.has(cardDigest(BASE, SITE)));
  });

  it('moves when the drawing changes, though the words do not', () => {
    // The cards are served immutable for a year. A new palette under the old
    // name would never reach anybody whose network holds the old picture.
    const repainted = cardLook({ ...SITE_THEME, accent: '#aa0000' }, isotipo);
    assert.notEqual(repainted, SITE.look);
    assert.notEqual(cardDigest(BASE, { ...SITE, look: repainted }), cardDigest(BASE, SITE));
  });

  it('moves when the mark itself changes', () => {
    const other = cardLook(SITE_THEME, isotipo.replace('M3 2h17', 'M3 2h18'));
    assert.notEqual(other, SITE.look);
  });

  it('names a path under the site directory, ending in .png', () => {
    assert.equal(
      cardPath('caso-2026-01-01', BASE, SITE),
      `/og/filtracion/caso-2026-01-01.${cardDigest(BASE, SITE)}.png`,
    );
  });

  it('is built with the directory the site publishes', () => {
    // `og-site.ts` cannot be imported here, so the one thing SITE copies from it
    // is read back out of the source.
    assert.match(readFileSync('src/lib/og-site.ts', 'utf8'), /dir: '\/og\/filtracion'/);
  });
});

describe('the card of one record', () => {
  it('says the organization, the headline, the date and the sector', () => {
    const record = incident();
    const card = cardForIncident(record, 'filtraciones.ar');
    assert.equal(card.kicker, record.organization);
    assert.equal(card.title, record.headline);
    assert.ok(card.sub.includes(String(new Date(`${record.date}T00:00:00Z`).getUTCFullYear())));
  });

  it('prints the level as a fact only when somebody confirmed the case', () => {
    const card = cardForIncident(incident({ verification: 'org-confirmed', risk: 'r3' }), 'x');
    assert.deepEqual([...card.chips], ['Confirmado', 'Riesgo: Alto']);
  });

  it('marks the level as potential while nobody has', () => {
    const card = cardForIncident(incident({ verification: 'reported', risk: 'r4' }), 'x');
    assert.deepEqual([...card.chips], ['Sin confirmar', 'Riesgo potencial: Muy alto']);
  });

  it('carries no level at all on a denial', () => {
    // A card is read far from the ficha, with no room for the condition the
    // level depends on, and «Muy alto» beside «Desmentido» contradicts itself.
    const card = cardForIncident(incident({ verification: 'denied', risk: 'r4' }), 'x');
    assert.deepEqual([...card.chips], ['Desmentido']);
    for (const chip of card.chips) assert.ok(!chip.includes('Riesgo'), chip);
  });

  it('describes itself for whoever cannot see it', () => {
    const record = incident();
    const card = cardForIncident(record, 'filtraciones.ar');
    const alt = cardAlt(card);
    assert.ok(alt.includes(record.headline), alt);
    assert.ok(alt.includes(record.organization), alt);
    for (const chip of card.chips) assert.ok(alt.includes(chip), alt);
  });

  it('states no figure in the heading of a card, as the ficha does not', () => {
    for (const record of INCIDENTS) {
      assert.doesNotMatch(cardForIncident(record, 'filtraciones.ar').title, /\d/, record.id);
    }
  });
});

describe('fitting text into the card', () => {
  it('measures a longer string as wider', () => {
    assert.ok(textWidth('iii', 40) < textWidth('WWW', 40));
    assert.ok(textWidth('hola', 40) < textWidth('hola hola', 40));
  });

  it('wraps without passing the width it was given', () => {
    const lines = wrap(INCIDENTS[0]!.headline, 60, 960, 3, true);
    assert.ok(lines.length <= 3);
    for (const line of lines) assert.ok(textWidth(line, 60, true) <= 960, line);
  });

  it('keeps every word when they all fit', () => {
    const words = 'uno dos tres cuatro'.split(' ');
    assert.deepEqual(wrap(words.join(' '), 30, 960, 3).join(' ').split(' '), words);
  });

  it('cuts with an ellipsis rather than overflow', () => {
    const long = 'palabra '.repeat(40).trim();
    const lines = wrap(long, 40, 400, 2);
    assert.equal(lines.length, 2);
    assert.ok(lines.at(-1)!.endsWith('…'));
    for (const line of lines) assert.ok(textWidth(line, 40) <= 400, line);
  });

  it('cuts a single word that fits in no line', () => {
    const cutText = cut('a'.repeat(200), 40, 300);
    assert.ok(cutText.endsWith('…'));
    assert.ok(textWidth(cutText, 40) <= 300);
  });

  it('leaves text alone when it already fits', () => {
    assert.equal(cut('corto', 40, 960), 'corto');
  });

  it('cuts a word in the middle of the text, not only on the last line', () => {
    // A single token wider than the box cannot break at a space. Left whole it
    // would be drawn running off the sheet: only the last line gets an ellipsis.
    const lines = wrap(`uno ${'x'.repeat(120)} dos`, 40, 400, 3);
    for (const line of lines) assert.ok(textWidth(line, 40) <= 400, line);
    assert.ok(lines.some((line) => line.includes('…')), lines.join(' | '));
  });
});

describe('the drawing', () => {
  it('is an SVG of the size the large card expects', () => {
    const svg = drawCard(BASE, isotipo);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.ok(svg.includes(`width="${OG_WIDTH}" height="${OG_HEIGHT}"`));
  });

  it('writes what the card says', () => {
    const svg = drawCard(BASE, isotipo);
    for (const text of [BASE.kicker, BASE.title, BASE.sub, ...BASE.chips, BASE.brand]) {
      assert.ok(svg.includes(text), text);
    }
  });

  it('escapes a headline that would otherwise break the document', () => {
    // Headlines come from the panel. One with an ampersand or a bracket must
    // end up as text, not as markup, or the build emits an invalid SVG.
    const svg = drawCard({ ...BASE, title: 'Datos de A&B <script>' }, isotipo);
    assert.ok(svg.includes('A&amp;B &lt;script&gt;'));
    assert.ok(!svg.includes('<script>'));
  });

  it('carries the isotype, without its own svg element', () => {
    const svg = drawCard(BASE, isotipo);
    assert.ok(svg.includes('M3 2h17'), 'the isotype strokes are missing');
    assert.equal(svg.match(/<svg/g)!.length, 1, 'an svg inside the svg');
    assert.ok(!svg.includes('<title'), 'the isotype a11y text belongs to the page, not here');
  });

  it('draws every published record without overflowing the heading box', () => {
    for (const record of INCIDENTS) {
      const card = cardForIncident(record, 'filtraciones.ar');
      const svg = drawCard(card, isotipo);
      const sizes = [...svg.matchAll(/font-size="(\d+)" font-weight="700" fill="#15161a"/g)];
      assert.ok(sizes.length >= 1 && sizes.length <= 3, `${record.id}: ${sizes.length} líneas`);
      const size = Number(sizes[0]![1]);
      // The heading box: three lines at the smallest size still clear the
      // quiet line under it.
      assert.ok(Math.round(size * 1.2) * sizes.length <= 260, record.id);
    }
  });

  it('keeps the chips clear of the mark on every published record', () => {
    // The chips grow from the left and the mark sits at a fixed distance from
    // the right margin. A long pair of labels used to run underneath it.
    for (const record of [...INCIDENTS, { ...INCIDENTS[0]!, verification: 'reported' as const, risk: 'r4' as const }]) {
      const card = cardForIncident(record, 'filtraciones.ar');
      const svg = drawCard(card, isotipo);
      const mark = svg.match(/<g transform="translate\((\d+) /);
      assert.ok(mark, 'the mark was not drawn');
      const markX = Number(mark[1]);
      const chips =[...svg.matchAll(/<rect x="(\d+)" y="\d+" width="(\d+)" height="52"/g)];
      assert.ok(chips.length >= 1, `${record.id} drew no chip`);
      for (const chip of chips) {
        const right = Number(chip[1]) + Number(chip[2]);
        assert.ok(right <= markX, `${record.id}: a chip ends at ${right}, past the mark at ${markX}`);
      }
    }
  });
});
