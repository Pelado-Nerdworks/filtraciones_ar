/**
 * Tests for the counting rules. Run with `npm test` (node:test, no test runner
 * dependency). These guard the two things that would quietly corrupt the
 * register: counting an incident twice, and letting risk drift away from the
 * data categories it is supposed to be derived from.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Incident } from '../src/types/incident.ts';
import { INCIDENTS } from '../src/data/incidents.ts';
import { deriveRisk } from '../src/lib/taxonomy.ts';
import {
  assertUniqueIds,
  availableYears,
  axisTicks,
  countBefore,
  countByMonthFrom,
  countByYear,
  countByYearFrom,
  coverageOf,
  foldForSearch,
  groupMonthsByYear,
  homeStats,
  onlyExposures,
  lastMonthOf,
  monthOf,
  SEARCH_START_MONTH,
  sortByDateDesc,
  uniqueById,
  yearOf,
  FIRST_YEAR,
  firstYearOf,
  SEARCH_START_YEAR,
} from '../src/lib/stats.ts';

function make(partial: Partial<Incident> & Pick<Incident, 'id' | 'date'>): Incident {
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

describe('the published register', () => {
  it('has unique ids', () => {
    assert.doesNotThrow(() => assertUniqueIds(INCIDENTS));
  });

  it('declares a risk that matches the documented rule', () => {
    for (const incident of onlyExposures(INCIDENTS)) {
      assert.equal(
        incident.risk,
        deriveRisk(incident.dataCategories),
        `risk mismatch on ${incident.id}`,
      );
    }
  });

  it('only contains dates inside the coverage period', () => {
    // The period follows the register rather than the other way round: the
    // oldest approved case defines where the axis starts, and no published
    // record may fall outside it.
    const coverage = coverageOf(INCIDENTS);
    for (const incident of INCIDENTS) {
      assert.match(incident.date, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(yearOf(incident) >= coverage.firstYear, `too old: ${incident.id}`);
      assert.ok(yearOf(incident) <= coverage.lastYear, `too new: ${incident.id}`);
    }
    assert.ok(coverage.firstYear <= FIRST_YEAR);
  });

  it('carries no synthetic record', () => {
    // The fixtures live under tests/ now. If one ever leaks into the published
    // dataset, this is where it gets caught.
    for (const incident of INCIDENTS) {
      assert.notEqual(incident.synthetic, true, `ficha sintética: ${incident.id}`);
    }
  });
});

describe('assertUniqueIds', () => {
  it('throws on a duplicate id', () => {
    const rows = [make({ id: 'a', date: '2023-01-01' }), make({ id: 'a', date: '2024-01-01' })];
    assert.throws(() => assertUniqueIds(rows), /Duplicate incident id: a/);
  });
});

describe('unique counting', () => {
  const rows = [
    make({ id: 'a', date: '2023-04-01', organization: 'Banco (ejemplo)' }),
    make({ id: 'b', date: '2023-09-01', organization: 'Banco (ejemplo)' }),
    make({ id: 'c', date: '2024-02-01', organization: 'Mutual (ejemplo)' }),
  ];

  it('counts an incident once even when its id repeats in the input', () => {
    const withDuplicate = [...rows, rows[0]!];
    assert.equal(uniqueById(withDuplicate).length, 3);
    assert.equal(homeStats(withDuplicate).incidentCount, 3);
  });

  it('counts an organization once across several incidents', () => {
    const stats = homeStats(rows);
    assert.equal(stats.incidentCount, 3);
    assert.equal(stats.organizationCount, 2);
    assert.equal(stats.repeatOrganizationCount, 1);
  });

  it('reports no figure instead of zero when nothing was informed', () => {
    const stats = homeStats(rows);
    assert.equal(stats.peopleAffectedLowerBound, null);
    assert.equal(stats.peopleAffectedFrom, 0);
  });

  it('sums only the incidents that reported a figure', () => {
    const stats = homeStats([
      make({ id: 'a', date: '2023-04-01', peopleAffected: 100 }),
      make({ id: 'b', date: '2023-05-01', peopleAffected: null }),
      make({ id: 'c', date: '2023-06-01', peopleAffected: 50 }),
    ]);
    assert.equal(stats.peopleAffectedLowerBound, 150);
    assert.equal(stats.peopleAffectedFrom, 2);
  });
});

describe('exposures and interruptions', () => {
  // An interruption is published too, but it exposed nothing: every figure that
  // speaks of exposed data has to leave it out, or the register would claim a
  // filtración that nobody documented.
  const mixed = [
    make({ id: 'a', date: '2026-01-01', peopleAffected: 100 }),
    make({
      id: 'b',
      date: '2026-02-01',
      kind: 'disruption',
      dataCategories: [],
      risk: 'r1',
      peopleAffected: 5000,
    }),
  ];

  it('keeps only the exposures', () => {
    assert.deepEqual(
      onlyExposures(mixed).map((incident) => incident.id),
      ['a'],
    );
  });

  it('counts the two kinds apart without losing the total', () => {
    const stats = homeStats(mixed);
    assert.equal(stats.incidentCount, 2);
    assert.equal(stats.exposureCount, 1);
    assert.equal(stats.disruptionCount, 1);
  });

  it('never counts people of a case that exposed nothing', () => {
    const stats = homeStats(mixed);
    assert.equal(stats.peopleAffectedLowerBound, 100);
    assert.equal(stats.peopleAffectedFrom, 1);
  });
});

describe('countByYear', () => {
  it('starts at 2023 and leaves no gap', () => {
    const buckets = countByYear(
      [make({ id: 'a', date: '2023-04-01' }), make({ id: 'b', date: '2026-04-01' })],
      2026,
    );
    assert.deepEqual(
      buckets.map((bucket) => [bucket.year, bucket.count]),
      [
        [2022, 0],
        [2023, 1],
        [2024, 0],
        [2025, 0],
        [2026, 1],
      ],
    );
  });

  it('covers a case older than the default start of the axis', () => {
    const buckets = countByYear(
      [make({ id: 'a', date: '2021-10-12' }), make({ id: 'b', date: '2023-01-01' })],
      2023,
    );
    assert.deepEqual(
      buckets.map((bucket) => [bucket.year, bucket.count]),
      [
        [2021, 1],
        [2022, 0],
        [2023, 1],
      ],
    );
  });

  it('matches the total number of incidents', () => {
    const buckets = countByYear(INCIDENTS, coverageOf(INCIDENTS).lastYear);
    const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
    assert.equal(total, homeStats(INCIDENTS).incidentCount);
  });
});

describe('the window of the active search', () => {
  const sample = [
    make({ id: 'a', date: '2021-10-12' }),
    make({ id: 'b', date: '2022-05-01' }),
    make({ id: 'c', date: '2023-01-01' }),
    make({ id: 'd', date: '2026-04-01' }),
  ];

  it('charts only the years the search swept', () => {
    const buckets = countByYearFrom(sample, SEARCH_START_YEAR, 2026);
    assert.deepEqual(
      buckets.map((bucket) => [bucket.year, bucket.count]),
      [
        [2023, 1],
        [2024, 0],
        [2025, 0],
        [2026, 1],
      ],
    );
  });

  it('starts at the requested year even when it predates the register axis', () => {
    const buckets = countByYearFrom(sample, 2020, 2022);
    assert.deepEqual(
      buckets.map((bucket) => [bucket.year, bucket.count]),
      [
        [2020, 0],
        [2021, 1],
        [2022, 1],
      ],
    );
  });

  it('returns no years when the requested window is reversed', () => {
    assert.deepEqual(countByYearFrom(sample, 2027, 2026), []);
  });

  it('counts the earlier cases that stay published', () => {
    assert.equal(countBefore(sample, SEARCH_START_YEAR), 2);
  });

  it('loses nothing: charted plus earlier is the whole register', () => {
    const charted = countByYearFrom(INCIDENTS, SEARCH_START_YEAR, coverageOf(INCIDENTS).lastYear)
      .reduce((sum, bucket) => sum + bucket.count, 0);
    assert.equal(
      charted + countBefore(INCIDENTS, SEARCH_START_YEAR),
      homeStats(INCIDENTS).incidentCount,
    );
  });

  it('counts each incident once', () => {
    const twice = [make({ id: 'a', date: '2021-10-12' }), make({ id: 'a', date: '2021-10-12' })];
    assert.equal(countBefore(twice, SEARCH_START_YEAR), 1);
  });
});

describe('the monthly axis of the home chart', () => {
  const sample = [
    make({ id: 'a', date: '2021-10-12' }),
    make({ id: 'b', date: '2023-01-20' }),
    make({ id: 'c', date: '2023-03-02' }),
    make({ id: 'd', date: '2023-03-28' }),
  ];

  it('leaves no month out between the ends', () => {
    const buckets = countByMonthFrom(sample, '2023-01', '2023-04');
    assert.deepEqual(
      buckets.map((bucket) => [bucket.month, bucket.count]),
      [
        ['2023-01', 1],
        ['2023-02', 0],
        ['2023-03', 2],
        ['2023-04', 0],
      ],
    );
  });

  it('crosses the end of the year', () => {
    const buckets = countByMonthFrom(
      [make({ id: 'a', date: '2023-12-31' }), make({ id: 'b', date: '2024-01-01' })],
      '2023-11',
      '2024-02',
    );
    assert.deepEqual(
      buckets.map((bucket) => [bucket.month, bucket.count]),
      [
        ['2023-11', 0],
        ['2023-12', 1],
        ['2024-01', 1],
        ['2024-02', 0],
      ],
    );
    assert.deepEqual(
      buckets.map((bucket) => [bucket.year, bucket.monthIndex]),
      [
        [2023, 11],
        [2023, 12],
        [2024, 1],
        [2024, 2],
      ],
    );
  });

  it('leaves out what is older than the start, and says nothing else does', () => {
    const buckets = countByMonthFrom(sample, SEARCH_START_MONTH, '2023-03');
    const charted = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
    assert.equal(charted, 3);
    assert.equal(countBefore(sample, SEARCH_START_YEAR), 1);
  });

  it('returns no month when the window is reversed', () => {
    assert.deepEqual(countByMonthFrom(sample, '2024-02', '2024-01'), []);
  });

  it('counts each incident once', () => {
    const twice = [make({ id: 'a', date: '2023-05-02' }), make({ id: 'a', date: '2023-05-02' })];
    assert.deepEqual(
      countByMonthFrom(twice, '2023-05', '2023-05').map((bucket) => bucket.count),
      [1],
    );
  });

  it('reports the month of the most recent case', () => {
    assert.equal(lastMonthOf(sample), '2023-03');
    assert.equal(lastMonthOf([]), null);
    assert.equal(monthOf(make({ id: 'a', date: '2024-07-09' })), '2024-07');
  });

  it('groups the months under their year, in order and without losing any', () => {
    const groups = groupMonthsByYear(countByMonthFrom(sample, '2022-12', '2023-03'));
    assert.deepEqual(
      groups.map((group) => [group.year, group.months.length, group.count]),
      [
        [2022, 1, 0],
        [2023, 3, 3],
      ],
    );
    assert.deepEqual(groups.flatMap((group) => group.months.map((m) => m.month)), [
      '2022-12',
      '2023-01',
      '2023-02',
      '2023-03',
    ]);
  });

  it('loses nothing: charted months plus earlier is the whole register', () => {
    const charted = countByMonthFrom(
      INCIDENTS,
      SEARCH_START_MONTH,
      lastMonthOf(INCIDENTS) ?? SEARCH_START_MONTH,
    ).reduce((sum, bucket) => sum + bucket.count, 0);
    assert.equal(
      charted + countBefore(INCIDENTS, SEARCH_START_YEAR),
      homeStats(INCIDENTS).incidentCount,
    );
  });

  it('starts the axis in January of the first year of the active search', () => {
    assert.equal(SEARCH_START_MONTH, `${SEARCH_START_YEAR}-01`);
  });
});

describe('the value axis', () => {
  it('counts in whole cases and never shows more than five ticks', () => {
    assert.deepEqual(axisTicks(1), [1, 0]);
    assert.deepEqual(axisTicks(2), [2, 1, 0]);
    assert.deepEqual(axisTicks(4), [4, 3, 2, 1, 0]);
    assert.deepEqual(axisTicks(6), [6, 4, 2, 0]);
    assert.deepEqual(axisTicks(10), [12, 9, 6, 3, 0]);
    for (const max of [1, 2, 3, 7, 13, 48, 101]) {
      const ticks = axisTicks(max);
      assert.ok(ticks.length <= 5, `too many ticks for ${max}`);
      assert.ok(ticks[0]! >= max, `top below the peak for ${max}`);
      assert.equal(ticks[ticks.length - 1], 0);
      assert.ok(
        ticks.every((tick) => Number.isInteger(tick)),
        `fractional tick for ${max}`,
      );
    }
  });

  it('keeps a scale even when the register is empty', () => {
    assert.deepEqual(axisTicks(0), [1, 0]);
  });
});

describe('coverageOf', () => {
  it('reports the newest date', () => {
    const coverage = coverageOf([
      make({ id: 'a', date: '2023-04-01' }),
      make({ id: 'b', date: '2025-12-31' }),
    ]);
    assert.equal(coverage.firstYear, FIRST_YEAR);
    assert.equal(coverage.lastYear, 2025);
    assert.equal(coverage.firstDate, '2023-04-01');
    assert.equal(coverage.lastDate, '2025-12-31');
  });

  it('reaches back to a case older than the usual start of the axis', () => {
    const coverage = coverageOf([
      make({ id: 'a', date: '2021-10-12' }),
      make({ id: 'b', date: '2026-01-02' }),
    ]);
    assert.equal(coverage.firstYear, 2021);
    assert.equal(coverage.firstDate, '2021-10-12');
    assert.equal(firstYearOf([make({ id: 'c', date: '2024-01-01' })]), FIRST_YEAR);
  });

  it('survives an empty register', () => {
    const coverage = coverageOf([]);
    assert.equal(coverage.lastDate, null);
    assert.equal(coverage.firstDate, null);
    assert.equal(coverage.firstYear, FIRST_YEAR);
    assert.deepEqual(homeStats([]).incidentCount, 0);
  });
});

describe('foldForSearch', () => {
  it('ignores case and accents', () => {
    assert.equal(foldForSearch('  Educación  '), 'educacion');
    assert.ok(foldForSearch('Universidad Nacional').includes('nacional'));
  });
});

describe('ordering', () => {
  it('lists the newest incident first', () => {
    const sorted = sortByDateDesc(INCIDENTS);
    assert.equal(sorted[0]?.date, coverageOf(INCIDENTS).lastDate);
    for (let i = 1; i < sorted.length; i += 1) {
      assert.ok(sorted[i - 1]!.date >= sorted[i]!.date, 'out of order');
    }
  });

  it('offers the available years newest first', () => {
    assert.deepEqual(
      availableYears([
        make({ id: 'a', date: '2023-04-01' }),
        make({ id: 'b', date: '2026-04-01' }),
        make({ id: 'c', date: '2026-08-01' }),
      ]),
      [2026, 2023],
    );
  });
});
