import type { Clock } from '../domain/clock.js';
import { addMonths, assertMonthKey } from '../domain/dates.js';
import { ValidationError } from '../domain/errors.js';
import { buildProjectionTimeline, type MonthlyProjectionPoint } from '../domain/projection.js';
import type { PurchasePlanReader } from '../repositories/ports/purchase-plan-repository.js';
import type { RecurrenceReader } from '../repositories/ports/recurrence-repository.js';
import type { TransactionReader } from '../repositories/ports/transaction-repository.js';

export interface ProjectionResult {
  startMonth: string;
  monthsCount: number;
  points: MonthlyProjectionPoint[];
}

export class ProjectionService {
  constructor(
    private readonly transactionReader: TransactionReader,
    private readonly recurrenceReader: RecurrenceReader,
    private readonly purchasePlanReader: PurchasePlanReader,
    private readonly clock: Clock,
  ) {}

  getProjection(startMonthParam?: string, monthsCount = 6): ProjectionResult {
    const startMonth = startMonthParam
      ? assertMonthKey(startMonthParam, 'startMonth')
      : this.clock.currentMonthKey();

    if (!Number.isInteger(monthsCount) || monthsCount < 1 || monthsCount > 24) {
      throw new ValidationError('O horizonte de projeção deve ser entre 1 e 24 meses.');
    }

    const endMonth = addMonths(startMonth, monthsCount - 1);
    const transactions = this.transactionReader.listByMonthRange(startMonth, endMonth);
    const recurringRules = this.recurrenceReader.list();
    const purchasePlans = this.purchasePlanReader.list();

    const points = buildProjectionTimeline({
      startMonth,
      monthsCount,
      transactions,
      recurringRules,
      purchasePlans,
    });

    return { startMonth, monthsCount, points };
  }
}
