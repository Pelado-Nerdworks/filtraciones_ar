/**
 * Tests for the statistics page aggregates.
 *
 * What these guard: that the three cuts the page presents as a breakdown of the
 * register really do partition it (they add up to the same total, with each
 * incident counted once), and that the one cut which deliberately overlaps is
 * not accidentally treated as a partition.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Incident } from '../src/types/incident.ts';
import { INCIDENTS } from '../src/data/incidents.ts';
import { homeStats, coverageOf } from '../src/lib/stats.ts';
import {
  countByCategory,
  countByRisk,
  countBySector,
  countByVerification,
  peopleFigures,
  repeatOrganizations,
  riskByYear,
  share,
} from '../src/lib/public-stats.ts';
import { VERIFICATION_ORDER } from '../src/lib/taxonomy.ts';

function make(
  partial: Partial<Incident> & Pick<Incident, 'id' | 'date'>,
): Incident {
  return {
    organization: 'Organización (ejemplo)',
    sector: 'otros',
    kind: 'exposure',
    headline: 'Correos',
    exposedSummary: 'Correos',
    dataCategories: ['email'],
    risk: 'r1',
    verification: 'reported',
    sources: [],
    peopleAffected: null,
    synthetic: true,
    ...partial,
  };
}

const TOTAL = homeStats(INCIDENTS).incidentCount;
const sum = (rows: readonly { count: number }[]): number =>
  rows.reduce((acc, row) => acc + row.count, 0);

describe('the three cuts partition the register', () => {
  it('sector adds up to the register', () => {
    assert.equal(sum(countBySector(INCIDENTS)), TOTAL);
  });

  it('risk adds up to the register', () => {
    assert.equal(sum(countByRisk(INCIDENTS)), TOTAL);
  });

  it('verification adds up to the register', () => {
    assert.equal(sum(countByVerification(INCIDENTS)), TOTAL);
  });

  it('risk by year adds up both ways', () => {
    const rows = riskByYear(INCIDENTS, coverageOf(INCIDENTS).lastYear);
    assert.equal(
      rows.reduce((acc, row) => acc + row.total, 0),
      TOTAL,
      'yearly totals',
    );
    for (const row of rows) {
      const levels =
        row.byRisk.r4 + row.byRisk.r3 + row.byRisk.r2 + row.byRisk.r1;
      assert.equal(levels, row.total, `levels of ${row.year}`);
    }
    // And the column totals match the standalone risk cut.
    for (const level of countByRisk(INCIDENTS)) {
      const column = rows.reduce((acc, row) => acc + row.byRisk[level.key], 0);
      assert.equal(column, level.count, `column ${level.key}`);
    }
  });
});

describe('counting each incident once', () => {
  const rows = [
    make({ id: 'a', date: '2023-04-01', sector: 'salud', risk: 'r4', dataCategories: ['health'] }),
    make({ id: 'b', date: '2024-04-01', sector: 'salud', risk: 'r1' }),
    make({ id: 'c', date: '2024-08-01', sector: 'comercio', risk: 'r1' }),
  ];

  it('ignores a repeated id in every cut', () => {
    const withDuplicate = [...rows, rows[0]!];
    assert.equal(sum(countBySector(withDuplicate)), 3);
    assert.equal(sum(countByRisk(withDuplicate)), 3);
    assert.equal(sum(countByVerification(withDuplicate)), 3);
  });

  it('orders sectors by count, busiest first', () => {
    assert.deepEqual(
      countBySector(rows).map((row) => [row.label, row.count]),
      [
        ['Salud', 2],
        ['Comercio', 1],
      ],
    );
  });

  it('leaves out sectors with no incidents', () => {
    assert.equal(
      countBySector(rows).some((row) => row.key === 'gobierno'),
      false,
    );
  });

  it('lists every risk level and every verification state, even at zero', () => {
    assert.deepEqual(
      countByRisk(rows).map((row) => row.key),
      ['r4', 'r3', 'r2', 'r1'],
    );
    assert.deepEqual(
      countByVerification(rows).map((row) => row.key),
      [...VERIFICATION_ORDER],
    );
    assert.equal(
      countByVerification(rows).find((row) => row.key === 'denied')?.count,
      0,
    );
  });
});

describe('countByCategory overlaps on purpose', () => {
  const rows = [
    make({ id: 'a', date: '2023-04-01', dataCategories: ['national-id', 'address'], risk: 'r3' }),
    make({ id: 'b', date: '2023-05-01', dataCategories: ['national-id'], risk: 'r3' }),
  ];

  it('counts one incident in each category it exposed', () => {
    assert.deepEqual(
      countByCategory(rows).map((row) => [row.key, row.count]),
      [
        ['national-id', 2],
        ['address', 1],
      ],
    );
  });

  it('adds up to more than the register, which is why it is labelled apart', () => {
    assert.equal(sum(countByCategory(rows)), 3);
    assert.ok(sum(countByCategory(rows)) > rows.length);
  });

  it('counts a category repeated inside one record only once', () => {
    const repeated = [
      make({ id: 'a', date: '2023-04-01', dataCategories: ['email', 'email'] }),
    ];
    assert.deepEqual(
      countByCategory(repeated).map((row) => [row.key, row.count]),
      [['email', 1]],
    );
  });

  it('never reports a share above 100 %', () => {
    for (const row of countByCategory(INCIDENTS)) {
      assert.ok(row.share <= 100, `${row.key} over 100 %`);
    }
  });
});

describe('an interruption never enters a figure about exposed data', () => {
  // It is published, and it counts as a case, but nothing of anybody's was out:
  // leaving it in the denominator would make every category look rarer, and
  // leaving it among the cases "without a figure" would read as a leak whose
  // scope we could not establish.
  const mixed = [
    make({
      id: 'a',
      date: '2026-01-01',
      dataCategories: ['national-id'],
      risk: 'r3',
      peopleAffected: 200,
    }),
    make({
      id: 'b',
      date: '2026-02-01',
      kind: 'disruption',
      dataCategories: [],
      risk: 'r1',
      peopleAffected: null,
    }),
  ];

  it('is not in the denominator of the categories', () => {
    assert.deepEqual(
      countByCategory(mixed).map((row) => [row.key, row.count, row.share]),
      [['national-id', 1, 100]],
    );
  });

  it('is not counted as an exposure without a figure', () => {
    const figures = peopleFigures(mixed);
    assert.equal(figures.withFigure, 1);
    assert.equal(figures.withoutFigure, 0);
    assert.equal(figures.lowerBound, 200);
  });
});

describe('share', () => {
  it('rounds to one decimal', () => {
    assert.equal(share(1, 3), 33.3);
    assert.equal(share(9, 36), 25);
  });

  it('returns 0 instead of NaN on an empty register', () => {
    assert.equal(share(0, 0), 0);
  });
});

describe('repeatOrganizations', () => {
  const rows = [
    make({ id: 'a', date: '2023-04-01', organization: 'Mutual (ejemplo)' }),
    make({ id: 'b', date: '2025-04-01', organization: 'Mutual (ejemplo)' }),
    make({ id: 'c', date: '2024-08-01', organization: 'Club (ejemplo)' }),
  ];

  it('only lists organizations with more than one incident', () => {
    assert.deepEqual(
      repeatOrganizations(rows).map((row) => [row.organization, row.count]),
      [['Mutual (ejemplo)', 2]],
    );
  });

  it('reports the most recent date of the group', () => {
    assert.equal(repeatOrganizations(rows)[0]?.lastDate, '2025-04-01');
  });

  it('agrees with the home KPI on the fixtures', () => {
    assert.equal(
      repeatOrganizations(INCIDENTS).length,
      homeStats(INCIDENTS).repeatOrganizationCount,
    );
  });
});

describe('peopleFigures', () => {
  it('separates the incidents with a figure from the ones without', () => {
    const figures = peopleFigures([
      make({ id: 'a', date: '2023-04-01', peopleAffected: 100 }),
      make({ id: 'b', date: '2023-05-01', peopleAffected: null }),
      make({ id: 'c', date: '2023-06-01', peopleAffected: 50 }),
    ]);
    assert.equal(figures.lowerBound, 150);
    assert.equal(figures.withFigure, 2);
    assert.equal(figures.withoutFigure, 1);
    assert.equal(figures.largest, 100);
  });

  it('reports no largest figure instead of zero when nobody informed one', () => {
    const figures = peopleFigures([make({ id: 'a', date: '2023-04-01' })]);
    assert.equal(figures.largest, null);
    assert.equal(figures.lowerBound, 0);
    assert.equal(figures.withoutFigure, 1);
  });

  it('agrees with the home KPI on the register', () => {
    const figures = peopleFigures(INCIDENTS);
    const home = homeStats(INCIDENTS);
    // The home page shows `null` when nobody reported a figure, where the sum
    // is 0: same fact, two ways of saying it.
    assert.equal(figures.lowerBound, home.peopleAffectedLowerBound ?? 0);
    assert.equal(figures.withFigure, home.peopleAffectedFrom);
    // Las cifras de personas sólo salen de las filtraciones: una interrupción
    // no expuso a nadie, así que no entra en este reparto.
    assert.equal(
      figures.withFigure + figures.withoutFigure,
      homeStats(INCIDENTS).exposureCount,
    );
  });
});

describe('an empty register', () => {
  it('produces no rows and no NaN', () => {
    assert.deepEqual(countBySector([]), []);
    assert.deepEqual(countByCategory([]), []);
    for (const row of countByRisk([])) {
      assert.equal(row.count, 0);
      assert.equal(row.share, 0);
    }
    const figures = peopleFigures([]);
    assert.equal(figures.largest, null);
    assert.equal(figures.withFigure, 0);
  });
});
