using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class ProjectionService(
    ITransactionReader txReader,
    IRecurrenceRepository recurrenceRepo,
    IPurchasePlanRepository planRepo,
    IClock clock)
{
    public (string StartMonth, int Months, List<MonthlyProjectionPoint> Points) GetProjection(string? startMonthParam, int monthsCount = 6)
    {
        var startMonth = !string.IsNullOrWhiteSpace(startMonthParam)
            ? Dates.AssertMonthKey(startMonthParam, "startMonth")
            : clock.CurrentMonthKey();
        var clamped = monthsCount is >= 1 and <= 24 ? monthsCount : 6;
        var endMonth = Dates.AddMonths(startMonth, clamped - 1);

        var txs = txReader.ListByMonthRange(startMonth, endMonth);
        var rules = recurrenceRepo.List();
        var plans = planRepo.List();

        return (startMonth, clamped, ProjectionLogic.BuildTimeline(startMonth, clamped, txs, rules, plans));
    }
}
