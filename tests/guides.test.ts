/**
 * The "¿Se filtraron tus datos?" guides.
 *
 * Two things are worth guarding here. First, that the guides stay derived from
 * the register: the cases a guide lists come from `INCIDENTS` filtered by
 * category, so a page cannot claim a case the register does not hold, and an
 * empty list is a real answer. Second, the content rules: the only law, deadline
 * and authority named are the ones the detail page already states, and there is
 * at most one external link.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DataCategory } from '../src/types/incident.ts';
import { INCIDENTS } from '../src/data/incidents.ts';
import { CATEGORY_LABEL } from '../src/lib/taxonomy.ts';
import {
  AAIP_URL,
  GUIDES,
  casesForGuide,
  guideBySlug,
  guideForCategory,
  guidePath,
} from '../src/lib/guides.ts';

/** Everything a guide shows as prose, in one string. */
function proseOf(guide: (typeof GUIDES)[number]): string {
  return [
    guide.heading,
    guide.title,
    guide.description,
    guide.what,
    ...guide.risks,
    ...guide.steps.flatMap((step) => [step.title, step.body]),
  ].join('\n');
}

const ALL_PROSE = GUIDES.map(proseOf).join('\n');

describe('the set of guides', () => {
  it('has one slug per guide, usable as a URL segment', () => {
    const slugs = GUIDES.map((guide) => guide.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const slug of slugs) {
      assert.match(slug, /^[a-z][a-z-]*[a-z]$/);
      assert.equal(guidePath(slug), `/guia/${slug}/`);
      assert.equal(guideBySlug(slug)?.slug, slug);
    }
    assert.equal(guideBySlug('no-existe'), undefined);
  });

  it('covers every category except the user profile, and none twice', () => {
    const covered = GUIDES.flatMap((guide) => [...guide.categories]);
    assert.equal(new Set(covered).size, covered.length);
    const expected = (Object.keys(CATEGORY_LABEL) as DataCategory[]).filter(
      (category) => category !== 'profile',
    );
    assert.deepEqual([...covered].sort(), [...expected].sort());
    assert.equal(guideForCategory('profile'), undefined);
    for (const category of expected) {
      assert.ok(guideForCategory(category)?.categories.includes(category), category);
    }
  });

  it('gives every guide a title, a description and steps', () => {
    for (const guide of GUIDES) {
      assert.ok(guide.title.includes('filtraciones.ar'), guide.slug);
      assert.ok(guide.description.length > 60, guide.slug);
      assert.ok(guide.description.length < 320, guide.slug);
      assert.ok(guide.risks.length >= 2, guide.slug);
      assert.ok(guide.steps.length >= 3, guide.slug);
      for (const step of guide.steps) {
        assert.ok(step.title.length > 0, guide.slug);
        assert.ok(step.body.length > 0, guide.slug);
      }
    }
  });
});

describe('what the guides are allowed to say', () => {
  it('names only the law, the deadline and the authority the fichas already name', () => {
    const laws = [...ALL_PROSE.matchAll(/Ley\s+\d+(?:\.\d+)*/g)].map((match) => match[0]);
    assert.deepEqual([...new Set(laws)], ['Ley 25.326']);
    const deadlines = [...ALL_PROSE.matchAll(/\d+\s+días?[^.,]*/g)].map((match) =>
      match[0].trim(),
    );
    assert.deepEqual([...new Set(deadlines)], ['10 días corridos desde la intimación fehaciente']);
    assert.ok(ALL_PROSE.includes('Agencia de Acceso a la Información Pública'));
  });

  it('invents no phone number and no other URL', () => {
    assert.equal(AAIP_URL, 'https://www.argentina.gob.ar/aaip/datospersonales');
    assert.deepEqual([...ALL_PROSE.matchAll(/https?:\/\/\S+/g)].map((m) => m[0]), []);
    assert.deepEqual([...ALL_PROSE.matchAll(/\b0?800[-\s]?\d/g)].map((m) => m[0]), []);
  });

  it('promises no outcome', () => {
    for (const forbidden of ['garantiza', 'se resuelve', 'resolvemos tu', 'te aseguramos']) {
      assert.ok(!ALL_PROSE.includes(forbidden), forbidden);
    }
  });
});

describe('the cases a guide lists', () => {
  it('takes them from the register, newest first, and nothing else', () => {
    for (const guide of GUIDES) {
      const cases = casesForGuide(guide, INCIDENTS);
      const ids = cases.map((incident) => incident.id);
      assert.equal(new Set(ids).size, ids.length, guide.slug);
      for (const incident of cases) {
        assert.ok(INCIDENTS.includes(incident), incident.id);
        assert.ok(
          guide.categories.some((category) => incident.dataCategories.includes(category)),
          `${guide.slug}: ${incident.id}`,
        );
      }
      const dates = cases.map((incident) => incident.date);
      assert.deepEqual(dates, [...dates].sort().reverse(), guide.slug);
    }
  });

  it('leaves out every record that did not expose the data', () => {
    for (const guide of GUIDES) {
      const listed = new Set(casesForGuide(guide, INCIDENTS).map((i) => i.id));
      for (const incident of INCIDENTS) {
        const exposed = guide.categories.some((category) =>
          incident.dataCategories.includes(category),
        );
        assert.equal(listed.has(incident.id), exposed, `${guide.slug}: ${incident.id}`);
      }
    }
  });

  it('returns an empty list instead of inventing one, without records', () => {
    for (const guide of GUIDES) {
      assert.deepEqual(casesForGuide(guide, []), []);
    }
  });
});
