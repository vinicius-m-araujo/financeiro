import { ValidationError } from './errors.js';

const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function isValidMonthKey(value: string): boolean {
  return MONTH_KEY_REGEX.test(value);
}

export function assertMonthKey(value: string, fieldName = 'competência'): string {
  if (!isValidMonthKey(value)) {
    throw new ValidationError(`O campo "${fieldName}" deve estar no formato YYYY-MM.`);
  }
  return value;
}

export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_REGEX.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function assertDateKey(value: string, fieldName = 'data'): string {
  if (!isValidDateKey(value)) {
    throw new ValidationError(`O campo "${fieldName}" deve ser uma data válida no formato YYYY-MM-DD.`);
  }
  return value;
}

export function monthKeyFromDate(dateKey: string): string {
  assertDateKey(dateKey);
  return dateKey.slice(0, 7);
}

export function addMonths(monthKey: string, delta: number): string {
  assertMonthKey(monthKey);
  const [year, month] = monthKey.split('-').map(Number);
  const totalMonths = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`;
}

export function compareMonths(a: string, b: string): number {
  assertMonthKey(a);
  assertMonthKey(b);
  return a.localeCompare(b);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function buildDateInMonth(monthKey: string, dayOfMonth: number): string {
  assertMonthKey(monthKey);
  const [year, month] = monthKey.split('-').map(Number);
  const safeDay = Math.min(Math.max(1, dayOfMonth), daysInMonth(year, month));
  return `${monthKey}-${String(safeDay).padStart(2, '0')}`;
}

export function buildMonthSequence(startMonth: string, count: number): string[] {
  assertMonthKey(startMonth);
  return Array.from({ length: count }, (_, idx) => addMonths(startMonth, idx));
}
