import type {
  RecurrenceFrequency,
  RecurringRuleRecord,
  TransactionType,
} from '../../domain/types.js';

export interface CreateRecurrenceInput {
  description: string;
  type: TransactionType;
  amountCents: number;
  frequency: RecurrenceFrequency;
  dayOfMonth: number;
  categoryId: number | null;
  accountId: number | null;
  creditCardId: number | null;
  startMonth: string;
  endMonth: string | null;
}

export interface UpdateRecurrenceInput {
  description?: string;
  type?: TransactionType;
  amountCents?: number;
  frequency?: RecurrenceFrequency;
  dayOfMonth?: number;
  categoryId?: number | null;
  accountId?: number | null;
  creditCardId?: number | null;
  startMonth?: string;
  endMonth?: string | null;
  isActive?: boolean;
}

export interface RecurrenceReader {
  list(): RecurringRuleRecord[];
  findById(id: number): RecurringRuleRecord | null;
}

export interface MonthRecurrenceEnsurer {
  ensureMonthMaterialized(month: string): void;
}

export interface RecurrenceSkipRecorder {
  markSkipped(ruleId: number, month: string): void;
}

export interface RecurrenceRuleUpdater {
  update(id: number, input: UpdateRecurrenceInput): RecurringRuleRecord | null;
}

export interface RecurrenceRepository extends RecurrenceReader, RecurrenceSkipRecorder, RecurrenceRuleUpdater {
  create(input: CreateRecurrenceInput): RecurringRuleRecord;
  delete(id: number): boolean;
  listSkippedRuleIdsForMonth(month: string): number[];
}
