namespace Financeiro.Domain;

public static class OverviewLogic
{
    public static MonthlySummary CalculateMonthlySummary(IReadOnlyList<TransactionRecord> items)
    {
        long realizedIncome = 0, projectedIncome = 0, realizedExpense = 0, projectedExpense = 0;

        foreach (var item in items)
        {
            if (item.Type == "income")
            {
                projectedIncome += item.AmountCents;
                if (item.Status == "paid") realizedIncome += item.AmountCents;
            }
            else
            {
                projectedExpense += item.AmountCents;
                if (item.Status == "paid") realizedExpense += item.AmountCents;
            }
        }

        return new MonthlySummary(
            realizedIncome,
            projectedIncome,
            realizedExpense,
            projectedExpense,
            realizedIncome - realizedExpense,
            projectedIncome - projectedExpense);
    }
}
