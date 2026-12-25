namespace Financeiro.Domain;

public sealed record MonthlyProjectionPoint(
    string Month,
    long IncomeCents,
    long BaseExpenseCents,
    long InstallmentsExpenseCents,
    long RecurringIncomeCents,
    long RecurringExpenseCents,
    long SimulatedPlansExpenseCents,
    long TotalIncomeCents,
    long TotalExpenseCents,
    long BalanceWithoutPlansCents,
    long BalanceWithPlansCents);

public static class ProjectionLogic
{
    public static List<MonthlyProjectionPoint> BuildTimeline(
        string startMonth,
        int monthsCount,
        IReadOnlyList<TransactionRecord> transactions,
        IReadOnlyList<RecurringRuleRecord> recurringRules,
        IReadOnlyList<PurchasePlanRecord> purchasePlans)
    {
        var months = Dates.BuildMonthSequence(startMonth, monthsCount);
        var simulatedByMonth = new Dictionary<string, long>();

        foreach (var plan in purchasePlans)
        {
            if (plan.Status != "planned" || !plan.IsSimulated) continue;
            var parts = Money.SplitInstallmentsCents(plan.EstimatedAmountCents, plan.InstallmentCount);
            for (var i = 0; i < parts.Count; i++)
            {
                var targetMonth = Dates.AddMonths(plan.PlannedStartMonth, i);
                simulatedByMonth[targetMonth] = simulatedByMonth.GetValueOrDefault(targetMonth) + parts[i];
            }
        }

        var materializedKeys = new HashSet<string>();
        foreach (var tx in transactions)
        {
            if (tx.RecurringRuleId.HasValue)
                materializedKeys.Add($"{tx.RecurringRuleId.Value}:{tx.CompetenceMonth}");
        }

        var points = new List<MonthlyProjectionPoint>(months.Count);
        foreach (var month in months)
        {
            long income = 0, baseExpense = 0, installmentsExpense = 0;
            foreach (var tx in transactions)
            {
                if (tx.CompetenceMonth != month) continue;
                if (tx.Type == "income") income += tx.AmountCents;
                else if (tx.InstallmentGroupId.HasValue) installmentsExpense += tx.AmountCents;
                else baseExpense += tx.AmountCents;
            }

            long recIncome = 0, recExpense = 0;
            foreach (var rule in recurringRules)
            {
                if (!RecurrenceLogic.DoesRuleApplyToMonth(rule, month)) continue;
                if (materializedKeys.Contains($"{rule.Id}:{month}")) continue;
                if (rule.Type == "income") recIncome += rule.AmountCents;
                else recExpense += rule.AmountCents;
            }

            var simulated = simulatedByMonth.GetValueOrDefault(month);
            var totalIncome = income + recIncome;
            var expenseWithoutPlans = baseExpense + installmentsExpense + recExpense;
            var totalExpense = expenseWithoutPlans + simulated;

            points.Add(new MonthlyProjectionPoint(
                month,
                income,
                baseExpense,
                installmentsExpense,
                recIncome,
                recExpense,
                simulated,
                totalIncome,
                totalExpense,
                totalIncome - expenseWithoutPlans,
                totalIncome - totalExpense));
        }

        return points;
    }
}
