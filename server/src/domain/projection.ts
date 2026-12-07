import { addMonths, buildMonthSequence } from './dates.js';
import { splitInstallmentsCents } from './money.js';
import { doesRuleApplyToMonth } from './recurrence.js';
import type {
  PurchasePlanRecord,
  RecurringRuleRecord,
  TransactionRecord,
} from './types.js';

export interface MonthlyProjectionPoint {
  month: string;
  incomeCents: number;
  baseExpenseCents: number;
  installmentsExpenseCents: number;
  recurringIncomeCents: number;
  recurringExpenseCents: number;
  simulatedPlansExpenseCents: number;
  totalIncomeCents: number;
  totalExpenseCents: number;
  balanceWithoutPlansCents: number;
  balanceWithPlansCents: number;
}

export function buildProjectionTimeline(params: {
  startMonth: string;
  monthsCount: number;
  transactions: readonly TransactionRecord[];
  recurringRules: readonly RecurringRuleRecord[];
  purchasePlans: readonly PurchasePlanRecord[];
}): MonthlyProjectionPoint[] {
  const months = buildMonthSequence(params.startMonth, params.monthsCount);

  // Pré-calcula parcelas simuladas por mês
  const simulatedByMonth = new Map<string, number>();
  for (const plan of params.purchasePlans) {
    if (plan.status !== 'planned' || !plan.isSimulated) continue;
    const parts = splitInstallmentsCents(plan.estimatedAmountCents, plan.installmentCount);
    parts.forEach((cents, idx) => {
      const targetMonth = addMonths(plan.plannedStartMonth, idx);
      simulatedByMonth.set(targetMonth, (simulatedByMonth.get(targetMonth) ?? 0) + cents);
    });
  }

  // Índice rápido para evitar duplicar recorrência já materializada no mês
  const materializedRuleKeys = new Set<string>();
  for (const tx of params.transactions) {
    if (tx.recurringRuleId !== null) {
      materializedRuleKeys.add(`${tx.recurringRuleId}:${tx.competenceMonth}`);
    }
  }

  return months.map((month) => {
    let incomeCents = 0;
    let baseExpenseCents = 0;
    let installmentsExpenseCents = 0;

    for (const tx of params.transactions) {
      if (tx.competenceMonth !== month) continue;
      if (tx.type === 'income') {
        incomeCents += tx.amountCents;
      } else if (tx.installmentGroupId !== null) {
        installmentsExpenseCents += tx.amountCents;
      } else {
        baseExpenseCents += tx.amountCents;
      }
    }

    let recurringIncomeCents = 0;
    let recurringExpenseCents = 0;

    for (const rule of params.recurringRules) {
      if (!doesRuleApplyToMonth(rule, month)) continue;
      if (materializedRuleKeys.has(`${rule.id}:${month}`)) continue;
      if (rule.type === 'income') {
        recurringIncomeCents += rule.amountCents;
      } else {
        recurringExpenseCents += rule.amountCents;
      }
    }

    const simulatedPlansExpenseCents = simulatedByMonth.get(month) ?? 0;
    const totalIncomeCents = incomeCents + recurringIncomeCents;
    const expenseWithoutPlansCents = baseExpenseCents + installmentsExpenseCents + recurringExpenseCents;
    const totalExpenseCents = expenseWithoutPlansCents + simulatedPlansExpenseCents;

    return {
      month,
      incomeCents,
      baseExpenseCents,
      installmentsExpenseCents,
      recurringIncomeCents,
      recurringExpenseCents,
      simulatedPlansExpenseCents,
      totalIncomeCents,
      totalExpenseCents,
      balanceWithoutPlansCents: totalIncomeCents - expenseWithoutPlansCents,
      balanceWithPlansCents: totalIncomeCents - totalExpenseCents,
    };
  });
}
