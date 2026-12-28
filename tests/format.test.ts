/**
 * Tests for the Argentine Spanish formatters. The month helpers below label the
 * home chart, where a wrong month would misdate a case on the front page.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  formatCount,
  formatLongDate,
  formatMonthInitial,
  formatMonthName,
  formatShortDate,
} from '../src/lib/format.ts';

describe('month labels', () => {
  it('reads a YYYY-MM key out in full', () => {
    assert.equal(formatMonthName('2023-06'), 'junio de 2023');
    assert.equal(formatMonthName('2026-12'), 'diciembre de 2026');
  });

  it('does not slip a month when the date is parsed in Argentina', () => {
    // UTC-3 would turn the first of the month into the last day of the one
    // before if the key were parsed as local time.
    assert.equal(formatMonthName('2024-01'), 'enero de 2024');
    assert.equal(formatLongDate('2024-01-01'), '1 de enero de 2024');
  });

  it('gives one letter per month for the axis', () => {
    assert.deepEqual(
      Array.from({ length: 12 }, (_, index) => formatMonthInitial(index + 1)).join(''),
      'EFMAMJJASOND',
    );
    assert.equal(formatMonthInitial(0), '');
    assert.equal(formatMonthInitial(13), '');
  });
});

describe('dates and counts', () => {
  it('keeps the dense form for table cells', () => {
    assert.equal(formatShortDate('2026-12-21'), '21 dic 2026');
  });

  it('separates thousands the Argentine way', () => {
    assert.equal(formatCount(6412), '6.412');
    assert.equal(formatCount(24), '24');
  });
});
