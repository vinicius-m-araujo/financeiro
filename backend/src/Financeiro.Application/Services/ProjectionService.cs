using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class ProjectionService(
    ITransactionReader transactionReader,
    IRecurrenceRepository recurrenceRepository,
    IPurchasePlanRepository purchasePlanRepository,
    IClock clock)
{
    public (string StartMonth, int Months, List<MonthlyProjectionPoint> Points) GetProjection(string? startMonthParam, int monthsCount = 6)
    {
        var startMonth = !string.IsNullOrWhiteSpace(startMonthParam)
            ? Dates.AssertMonthKey(startMonthParam, "startMonth")
            : clock.CurrentMonthKey();
        var clampedMonthsCount = monthsCount is >= 1 and <= 24 ? monthsCount : 6;
        var endMonth = Dates.AddMonths(startMonth, clampedMonthsCount - 1);

        var transactions = transactionReader.ListByMonthRange(startMonth, endMonth);
        var recurringRules = recurrenceRepository.List();
        var purchasePlans = purchasePlanRepository.List();

        var points = ProjectionLogic.BuildTimeline(startMonth, clampedMonthsCount, transactions, recurringRules, purchasePlans);
        return (startMonth, clampedMonthsCount, points);
    }
}
