import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addMonths,
  buildDateInMonth,
  buildMonthSequence,
  isValidDateKey,
  isValidMonthKey,
  monthKeyFromDate,
} from '../../src/domain/dates.js';

describe('dates domain helpers', () => {
  it('valida YYYY-MM e YYYY-MM-DD respeitando calendário', () => {
    assert.equal(isValidMonthKey('2026-12'), true);
    assert.equal(isValidMonthKey('2026-13'), false);
    assert.equal(isValidDateKey('2024-02-29'), true);
    assert.equal(isValidDateKey('2026-02-29'), false);
  });

  it('soma meses com virada de ano sem erro de fuso', () => {
    assert.equal(addMonths('2026-11', 2), '2027-01');
    assert.equal(addMonths('2026-01', -1), '2025-12');
    assert.equal(monthKeyFromDate('2026-12-07'), '2026-12');
  });

  it('ajusta dia do mês para meses mais curtos', () => {
    assert.equal(buildDateInMonth('2026-02', 31), '2026-02-28');
    assert.equal(buildDateInMonth('2024-02', 31), '2024-02-29');
  });

  it('gera sequência de meses para projeções', () => {
    assert.deepEqual(buildMonthSequence('2026-11', 4), ['2026-11', '2026-12', '2027-01', '2027-02']);
  });
});
