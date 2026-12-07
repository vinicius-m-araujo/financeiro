import { assertMonthKey, compareMonths } from './dates.js';
import type { RecurrenceFrequency, RecurringRuleRecord } from './types.js';

type FrequencyMatcher = (rule: RecurringRuleRecord, monthKey: string) => boolean;

const FREQUENCY_MATCHERS: Record<RecurrenceFrequency, FrequencyMatcher> = {
  monthly: () => true,
  yearly: (rule, monthKey) => rule.startMonth.slice(5, 7) === monthKey.slice(5, 7),
};

export function doesRuleApplyToMonth(rule: RecurringRuleRecord, monthKey: string): boolean {
  assertMonthKey(monthKey, 'monthKey');
  if (!rule.isActive) return false;
  if (compareMonths(monthKey, rule.startMonth) < 0) return false;
  if (rule.endMonth && compareMonths(monthKey, rule.endMonth) > 0) return false;

  const matcher = FREQUENCY_MATCHERS[rule.frequency];
  return matcher(rule, monthKey);
}
