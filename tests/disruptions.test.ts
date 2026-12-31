/**
 * The published interruptions and the line that separates them from the
 * register of filtraciones.
 *
 * One rule governs all of it: an interruption is a case where no exposure of
 * personal data could be established, so nothing about it may read as a
 * filtración. These tests hold that line where it can actually break — the
 * figures, the pages, the sitemap, the social card and the MCP bundle — because
 * every one of those surfaces was written when the register had one kind of
 * record only.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';

import { DISRUPTIONS, INCIDENTS } from '../src/data/incidents.ts';
import {
  DISRUPTION_NOTICE,
  disruptionFacts,
  disruptionOpenQuestions,
  disruptionPath,
  disruptionStandfirst,
  organizationExposures,
} from '../src/lib/disruption-detail.ts';
import { cardForIncident } from '../src/lib/og-card.ts';
import { interrupcionPath, sitemapEntries } from '../src/lib/seo.ts';
import { homeStats } from '../src/lib/stats.ts';
import type { Incident } from '../src/types/incident.ts';

const page = readFileSync('src/pages/interrupcion/[id].astro', 'utf8');
const home = readFileSync('src/pages/index.astro', 'utf8');

/** An interruption, shaped the way the loader lets one through. */
function disruption(overrides: Partial<Incident> = {}): Incident {
  return {
    id: 'organizacion-2026-12-27',
    kind: 'disruption',
    date: '2026-12-27',
    organization: 'Organización (ejemplo)',
    sector: 'finanzas',
    headline: 'La organización confirmó una caída y niega exposición de datos',
    exposedSummary: 'El servicio estuvo caído dos días. La empresa dice que no hubo acceso a datos.',
    dataCategories: [],
    risk: 'r1',
    verification: 'org-confirmed',
    peopleAffected: null,
    sources: [
      {
        outlet: 'Medio',
        title: 'Nota',
        url: 'https://medio.example/nota',
        publishedOn: '2026-12-28',
      },
    ],
    ...overrides,
  };
}

describe('the published interruptions', () => {
  it('are kept out of the register of filtraciones', () => {
    const ids = new Set(INCIDENTS.map((incident) => incident.id));
    for (const record of DISRUPTIONS) {
      assert.equal(record.kind, 'disruption', record.id);
      assert.ok(!ids.has(record.id), `${record.id} está en las dos listas`);
    }
  });

  it('expose nothing and carry the floor level, which no page prints', () => {
    for (const record of DISRUPTIONS) {
      assert.deepEqual(record.dataCategories, [], record.id);
      assert.equal(record.risk, 'r1', record.id);
    }
  });

  it('leave every figure of the home page untouched', () => {
    // The census counts exposures. Feeding it the disruptions too would change
    // the only number the site is known for.
    const stats = homeStats(INCIDENTS);
    assert.equal(stats.incidentCount, INCIDENTS.length);
    assert.ok(
      DISRUPTIONS.every((record) => !INCIDENTS.includes(record)),
      'una interrupción llegó a la lista que se cuenta',
    );
  });

  it('are published with a public source each', () => {
    for (const record of DISRUPTIONS) {
      assert.ok(record.sources.length > 0, record.id);
      assert.ok(
        record.sources.every((source) => source.url.startsWith('https://')),
        record.id,
      );
    }
  });
});

describe('what the page of an interruption says', () => {
  it('leads with the notice that this is not a filtración', () => {
    assert.match(DISRUPTION_NOTICE.statement, /no hay exposición de datos acreditada/i);
    assert.match(DISRUPTION_NOTICE.detail, /no documenta una filtración/i);
    // The notice is printed unconditionally, before the summary.
    assert.ok(page.indexOf('DISRUPTION_NOTICE.statement') < page.indexOf('exposedSummary'));
    assert.doesNotMatch(page, /unconfirmedNotice/);
  });

  it('never prints a risk level or a data category', () => {
    // The level on these records is a floor the panel writes, not a finding.
    // Printing it would be stating something about data nobody says leaked.
    for (const forbidden of ['RiskChip', 'riskDisplay', 'CATEGORY_LABEL', 'guideForCategory', 'RISK_LABEL']) {
      assert.ok(!page.includes(forbidden), `la página usa ${forbidden}`);
    }
    assert.ok(!page.includes('record.risk'), 'la página imprime el nivel');
    assert.ok(!page.includes('dataCategories'), 'la página imprime categorías');
  });

  it('prints the approved summary verbatim and the sources with their dates', () => {
    assert.match(page, /\{record\.exposedSummary\}/);
    assert.match(page, /record\.sources\.map/);
    assert.match(page, /source\.publishedOn/);
  });

  it('states the verification and the date, the same two axes as a ficha', () => {
    assert.match(page, /<VerificationChip state=\{record\.verification\} \/>/);
    assert.match(page, /formatLongDate\(record\.date\)/);
  });

  it('lives under a path of its own', () => {
    assert.equal(disruptionPath({ id: 'caso-2026-01-01' }), '/interrupcion/caso-2026-01-01');
    assert.equal(interrupcionPath('caso-2026-01-01'), '/interrupcion/caso-2026-01-01/');
  });
});

describe('the text the page derives', () => {
  it('says what was established without naming an exposure', () => {
    const facts = disruptionFacts(disruption());
    assert.ok(facts.length >= 3);
    assert.ok(facts.some((fact) => /no registramos datos personales expuestos/i.test(fact)));
    assert.ok(facts.some((fact) => /confirmó el incidente/i.test(fact)));
    for (const fact of facts) {
      assert.doesNotMatch(fact, /riesgo/i);
    }
  });

  it('keeps the question that would change the kind of record at the top', () => {
    const open = disruptionOpenQuestions(disruption());
    assert.match(open[0] ?? '', /Si hubo acceso a datos personales/);
    assert.match(open[0] ?? '', /pasa a ser una filtración/);
  });

  it('asks for independent verification only when the organization is the source', () => {
    const fromOrg = disruptionOpenQuestions(disruption());
    assert.ok(fromOrg.some((item) => /fuente independiente/i.test(item)));
    const ours = disruptionOpenQuestions(disruption({ verification: 'verified' }));
    assert.ok(!ours.some((item) => /fuente independiente/i.test(item)));
  });

  it('writes a standfirst with the verification and no level', () => {
    const text = disruptionStandfirst(disruption());
    assert.match(text, /Interrupción de servicio/);
    assert.match(text, /confirmado por la organización/i);
    assert.doesNotMatch(text, /riesgo/i);
  });

  it('offers no link to a listing that would come back empty', () => {
    const none = organizationExposures(disruption(), INCIDENTS);
    assert.equal(none.count, 0);
    assert.equal(none.href, null);
    const shared = INCIDENTS[0];
    assert.ok(shared);
    const together = organizationExposures(
      disruption({ organization: shared.organization }),
      INCIDENTS,
    );
    assert.ok(together.count >= 1);
    assert.ok(together.href?.startsWith('/?org='));
  });

  it('counts what the listing would show, with the names folded', () => {
    // The listing filters rows whose folded organization *contains* the folded
    // query (`scripts/home-filters.ts`, over the `data-org` the table writes).
    // Counting with exact equality would promise a number that the filtered
    // listing contradicts as soon as the register spells the same organization
    // two ways.
    const exposures = [
      { ...disruption({ id: 'ripio-sa-2026-03-02', organization: 'RIPIO S.A.' }), kind: 'exposure' as const },
      { ...disruption({ id: 'otra-2026-04-02', organization: 'Otra' }), kind: 'exposure' as const },
    ];
    const folded = organizationExposures(disruption({ organization: 'Ripio' }), exposures);
    assert.equal(folded.count, 1);
    assert.equal(folded.href, '/?org=ripio#listado');
  });
});

describe('the home page block', () => {
  it('lists the interruptions apart, under their own anchor', () => {
    assert.match(home, /id="interrupciones"/);
    assert.match(home, /No son filtraciones/);
    assert.match(home, /disruptionPath\(record\)/);
    // After the table of the register, never inside it.
    assert.ok(home.indexOf('id="interrupciones"') > home.indexOf('<IncidentTable'));
  });

  it('counts the register, not the rows', () => {
    // The paragraph of the block says how many filtraciones there are, and that
    // figure has to be the one of the register, the interruptions excluded.
    assert.match(home, /const stats = homeStats\(INCIDENTS\);/);
    assert.match(home, /const disruptions = sortByDateDesc\(DISRUPTIONS\);/);
  });
});

describe('the sitemap', () => {
  it('lists the interruptions under their own path, after the fichas', () => {
    const entries = sitemapEntries(INCIDENTS, DISRUPTIONS);
    for (const record of DISRUPTIONS) {
      const found = entries.find(
        (entry) => entry.loc === `https://filtraciones.ar${interrupcionPath(record.id)}`,
      );
      assert.ok(found, record.id);
      assert.equal(found?.lastmod, record.date);
    }
    const firstDisruption = entries.findIndex((entry) => entry.loc.includes('/interrupcion/'));
    const lastFicha = entries.map((entry) => entry.loc.includes('/filtracion/')).lastIndexOf(true);
    if (firstDisruption !== -1) assert.ok(firstDisruption > lastFicha);
  });

  it('refuses an id shared by the two kinds', () => {
    const clash = INCIDENTS[0];
    assert.ok(clash);
    assert.throws(
      () => sitemapEntries(INCIDENTS, [{ ...clash, kind: 'disruption' }]),
      /duplicated incident id/,
    );
  });
});

describe('the social card of an interruption', () => {
  it('says what it is and carries no level', () => {
    const card = cardForIncident(disruption(), 'filtraciones.ar');
    assert.deepEqual(card.chips, ['Interrupción de servicio', 'Confirmado']);
    for (const chip of card.chips) {
      assert.doesNotMatch(chip, /riesgo/i);
    }
  });

  it('is drawn from a directory that does not say «filtracion»', () => {
    const site = readFileSync('src/lib/og-site.ts', 'utf8');
    assert.match(site, /dir: '\/og\/interrupcion'/);
    const route = readFileSync('src/pages/og/interrupcion/[file].png.ts', 'utf8');
    assert.match(route, /OG_DISRUPTION_SITE/);
    assert.match(route, /DISRUPTIONS/);
  });
});

describe('the MCP bundle', () => {
  const bundle = JSON.parse(readFileSync('examples/prod/mcp/register.json', 'utf8')) as {
    schemaVersion: number;
    incidents: { id: string }[];
    disruptions: Record<string, unknown>[];
    stats: Record<string, unknown>;
  };

  it('keeps the two kinds apart', () => {
    assert.equal(bundle.schemaVersion, 2);
    assert.equal(bundle.incidents.length, INCIDENTS.length);
    assert.equal(bundle.disruptions.length, DISRUPTIONS.length);
    const ids = new Set(bundle.incidents.map((item) => item.id));
    for (const record of bundle.disruptions) {
      assert.ok(!ids.has(record['id'] as string));
    }
  });

  it('carries the notice on every interruption, and nothing that reads as an exposure', () => {
    for (const record of bundle.disruptions) {
      assert.equal(record['kind'], 'disruption');
      const notice = record['kindNotice'] as { statement: string; detail: string };
      assert.equal(notice.statement, DISRUPTION_NOTICE.statement);
      assert.equal(notice.detail, DISRUPTION_NOTICE.detail);
      assert.match(record['url'] as string, /^https:\/\/filtraciones\.ar\/interrupcion\//);
      for (const field of ['risk', 'riskLabel', 'dataCategories', 'exposedData', 'peopleAffected']) {
        assert.ok(!(field in record), `${record['id']} trae ${field}`);
      }
    }
  });

  it('counts them outside every other figure', () => {
    assert.equal(bundle.stats['incidentCount'], INCIDENTS.length);
    assert.equal(bundle.stats['disruptionCount'], DISRUPTIONS.length);
    assert.ok((bundle.stats['disruptionNote'] as string).length > 0);
  });
});
