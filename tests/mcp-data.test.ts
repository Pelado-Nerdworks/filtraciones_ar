/**
 * The MCP Lambda serves a compiled copy of the public register. These tests
 * keep that copy in lockstep with the website's source of truth and check the
 * fields the public connection page promises.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';

import { INCIDENTS } from '../src/data/incidents.ts';
import { CONFIRMED_VERIFICATIONS } from '../src/lib/taxonomy.ts';
import { buildMcpData, renderMcpData } from '../tools/build-mcp-data.ts';

const committed = readFileSync('examples/prod/mcp/register.json', 'utf8');

describe('MCP data bundle', () => {
  it('is exactly what `npm run mcp:data` generates from the register', () => {
    assert.equal(committed, renderMcpData());
  });

  it('has one record per published incident, newest first, with stable ids', () => {
    const data = JSON.parse(committed) as ReturnType<typeof buildMcpData>;
    assert.equal(data.incidents.length, INCIDENTS.length);
    assert.equal(new Set(data.incidents.map((item) => item.id)).size, INCIDENTS.length);
    const dates = data.incidents.map((item) => item.date);
    assert.deepEqual(dates, [...dates].sort().reverse());
    for (const item of data.incidents) {
      assert.ok(item.url.startsWith('https://filtraciones.ar/filtracion/'));
      assert.ok(item.url.endsWith('/'));
      assert.ok(item.summary.length > 0);
      assert.ok(item.headline.length > 0);
      // Una interrupción no expuso nada: lo que no puede pasar es que una
      // filtración viaje sin categorías.
      assert.equal(item.exposedData.length > 0, item.kind === 'exposure');
      assert.ok(item.sources.every((source) => source.url.startsWith('https://')));
      assert.equal(item.sourceCount, item.sources.length);
    }
  });

  it('carries the verification notice for every unconfirmed or denied case and none for confirmed ones', () => {
    const data = JSON.parse(committed) as ReturnType<typeof buildMcpData>;
    for (const item of data.incidents) {
      const confirmed = (CONFIRMED_VERIFICATIONS as readonly string[]).includes(item.verification);
      if (confirmed) {
        assert.equal(item.verificationNotice, null, item.id);
      } else {
        assert.ok(item.verificationNotice !== null, item.id);
        assert.ok(item.verificationNotice?.statement.length, item.id);
        const expected =
          item.verification === 'denied'
            ? 'La organización desmintió este caso.'
            : item.verification === 'in-review'
              ? 'La organización todavía no confirmó este caso.'
              : 'La organización no confirmó este caso.';
        assert.equal(item.verificationNotice?.statement, expected, item.id);
      }
    }
  });

  it('publishes stats whose partitions add up to the incident count', () => {
    const { stats } = JSON.parse(committed) as ReturnType<typeof buildMcpData>;
    const total = INCIDENTS.length;
    assert.equal(stats.incidentCount, total);
    assert.equal(
      stats.byRisk.reduce((sum, row) => sum + row.count, 0),
      total,
    );
    assert.equal(
      stats.byVerification.reduce((sum, row) => sum + row.count, 0),
      total,
    );
    assert.equal(
      stats.bySector.reduce((sum, row) => sum + row.count, 0),
      total,
    );
    assert.equal(
      stats.byYear.reduce((sum, row) => sum + row.total, 0),
      total,
    );
    assert.equal(stats.peopleAffected.withFigure, 0);
    assert.equal(stats.peopleAffected.lowerBound, null);
  });
});
