import type { MonthlyProjectionPoint } from '../api/projection';

export type IncomeSimulationMode = 'floor' | 'fixed';

export interface ProjectionSimulationOptions {
  simulatedIncomeCents: number | null;
  mode: IncomeSimulationMode;
  extraVariableExpenseCents: number;
}

export interface ProjectionSummary {
  totalIncomeCents: number;
  totalBaseAndRecurringExpenseCents: number;
  totalInstallmentsExpenseCents: number;
  totalSimulatedPlansExpenseCents: number;
  totalExpenseCents: number;
  totalBalanceWithoutPlansCents: number;
  totalBalanceWithPlansCents: number;
  averageMonthlyBalanceCents: number;
  deltaBalanceWithPlansCents: number;
}

export interface ProjectionSimulationResult {
  points: MonthlyProjectionPoint[];
  summary: ProjectionSummary;
  isActive: boolean;
}

export function applyProjectionSimulation(
  originalPoints: MonthlyProjectionPoint[],
  options: ProjectionSimulationOptions,
): ProjectionSimulationResult {
  const hasIncomeOverride =
    options.simulatedIncomeCents !== null && options.simulatedIncomeCents >= 0;
  const extraExpense = Math.max(0, Math.round(options.extraVariableExpenseCents));
  const isActive = hasIncomeOverride || extraExpense > 0;

  let originalTotalBalanceWithPlans = 0;
  let totalIncomeCents = 0;
  let totalBaseAndRecurringExpenseCents = 0;
  let totalInstallmentsExpenseCents = 0;
  let totalSimulatedPlansExpenseCents = 0;
  let totalExpenseCents = 0;
  let totalBalanceWithoutPlansCents = 0;
  let totalBalanceWithPlansCents = 0;

  const points = originalPoints.map((point) => {
    originalTotalBalanceWithPlans += point.balanceWithPlansCents;

    const simulatedTotalIncome = hasIncomeOverride
      ? options.mode === 'fixed'
        ? options.simulatedIncomeCents!
        : Math.max(point.totalIncomeCents, options.simulatedIncomeCents!)
      : point.totalIncomeCents;

    const incomeDelta = simulatedTotalIncome - point.totalIncomeCents;
    const adjustedBaseExpense = point.baseExpenseCents + extraExpense;
    const expenseWithoutPlans =
      adjustedBaseExpense + point.installmentsExpenseCents + point.recurringExpenseCents;
    const adjustedTotalExpense = expenseWithoutPlans + point.simulatedPlansExpenseCents;
    const adjustedBalanceWithoutPlans = simulatedTotalIncome - expenseWithoutPlans;
    const adjustedBalanceWithPlans = simulatedTotalIncome - adjustedTotalExpense;

    totalIncomeCents += simulatedTotalIncome;
    totalBaseAndRecurringExpenseCents += adjustedBaseExpense + point.recurringExpenseCents;
    totalInstallmentsExpenseCents += point.installmentsExpenseCents;
    totalSimulatedPlansExpenseCents += point.simulatedPlansExpenseCents;
    totalExpenseCents += adjustedTotalExpense;
    totalBalanceWithoutPlansCents += adjustedBalanceWithoutPlans;
    totalBalanceWithPlansCents += adjustedBalanceWithPlans;

    return {
      ...point,
      incomeCents: point.incomeCents + incomeDelta,
      baseExpenseCents: adjustedBaseExpense,
      totalIncomeCents: simulatedTotalIncome,
      totalExpenseCents: adjustedTotalExpense,
      balanceWithoutPlansCents: adjustedBalanceWithoutPlans,
      balanceWithPlansCents: adjustedBalanceWithPlans,
    };
  });

  const monthsCount = Math.max(1, originalPoints.length);

  return {
    points,
    isActive,
    summary: {
      totalIncomeCents,
      totalBaseAndRecurringExpenseCents,
      totalInstallmentsExpenseCents,
      totalSimulatedPlansExpenseCents,
      totalExpenseCents,
      totalBalanceWithoutPlansCents,
      totalBalanceWithPlansCents,
      averageMonthlyBalanceCents: Math.round(totalBalanceWithPlansCents / monthsCount),
      deltaBalanceWithPlansCents: totalBalanceWithPlansCents - originalTotalBalanceWithPlans,
    },
  };
}
