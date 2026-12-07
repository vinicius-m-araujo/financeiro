import { compareMonths } from './dates.js';
import type { SavingsBoxRecord } from './types.js';

export interface SavingsBoxSummary extends SavingsBoxRecord {
  remainingCents: number;
  progressPercent: number;
  monthlySuggestedCents: number | null;
}

function monthsInclusiveDelta(fromMonth: string, toMonth: string): number {
  const [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm) + 1;
}

export function calculateSavingsBoxSummary(
  box: SavingsBoxRecord,
  currentMonth: string,
): SavingsBoxSummary {
  const remainingCents = Math.max(0, box.targetAmountCents - box.currentAmountCents);
  const progressPercent =
    box.targetAmountCents > 0
      ? Math.min(100, Math.round((box.currentAmountCents / box.targetAmountCents) * 100))
      : 0;

  let monthlySuggestedCents: number | null = null;
  if (box.targetMonth && remainingCents > 0) {
    if (compareMonths(box.targetMonth, currentMonth) >= 0) {
      const months = Math.max(1, monthsInclusiveDelta(currentMonth, box.targetMonth));
      monthlySuggestedCents = Math.ceil(remainingCents / months);
    } else {
      monthlySuggestedCents = remainingCents;
    }
  }

  return {
    ...box,
    remainingCents,
    progressPercent,
    monthlySuggestedCents,
  };
}
