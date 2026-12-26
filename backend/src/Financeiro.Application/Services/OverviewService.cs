using Financeiro.Domain;

namespace Financeiro.Application;

public sealed record OverviewCounts(int Categories, int CreditCards, int PurchasePlans, int MonthTransactions);
public sealed record OverviewResult(string Month, MonthlySummary Summary, OverviewCounts Counts);

public sealed class OverviewService(
    ITransactionReader txReader,
    ICategoryReader categoryReader,
    IOverviewMetricsReader metricsReader,
    IClock clock,
    IRecurrenceMaterializer? recurrenceMaterializer = null)
{
    public OverviewResult GetMonthlyOverview(string? monthParam = null)
    {
        var month = !string.IsNullOrWhiteSpace(monthParam)
            ? Dates.AssertMonthKey(monthParam, "month")
            : clock.CurrentMonthKey();

        recurrenceMaterializer?.EnsureMonthMaterialized(month);
        var items = txReader.ListByFilter(new TransactionFilter(month));

        return new OverviewResult(
            month,
            OverviewLogic.CalculateMonthlySummary(items),
            new OverviewCounts(
                categoryReader.Count(),
                metricsReader.CountCreditCards(),
                metricsReader.CountPurchasePlans(),
                items.Count));
    }
}
