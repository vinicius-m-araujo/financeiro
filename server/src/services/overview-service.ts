import type { Clock } from '../domain/clock.js';
import { assertMonthKey } from '../domain/dates.js';
import { calculateMonthlySummary } from '../domain/overview.js';
import type { MonthlySummary } from '../domain/types.js';
import type { CategoryReader } from '../repositories/ports/category-repository.js';
import type { OverviewMetricsReader } from '../repositories/ports/overview-metrics-reader.js';
import type { MonthRecurrenceEnsurer } from '../repositories/ports/recurrence-repository.js';
import type { TransactionReader } from '../repositories/ports/transaction-repository.js';

export interface OverviewResult {
  month: string;
  summary: MonthlySummary;
  counts: {
    categories: number;
    creditCards: number;
    purchasePlans: number;
    monthTransactions: number;
  };
}

export class OverviewService {
  constructor(
    private readonly transactionReader: TransactionReader,
    private readonly categoryReader: CategoryReader,
    private readonly metricsReader: OverviewMetricsReader,
    private readonly clock: Clock,
    private readonly monthEnsurer?: MonthRecurrenceEnsurer,
  ) {}

  getMonthlyOverview(monthParam?: string): OverviewResult {
    const month = monthParam ? assertMonthKey(monthParam, 'month') : this.clock.currentMonthKey();
    this.monthEnsurer?.ensureMonthMaterialized(month);
    const items = this.transactionReader.listByFilter({ month });

    return {
      month,
      summary: calculateMonthlySummary(items),
      counts: {
        categories: this.categoryReader.count(),
        creditCards: this.metricsReader.countCreditCards(),
        purchasePlans: this.metricsReader.countPurchasePlans(),
        monthTransactions: items.length,
      },
    };
  }
}
