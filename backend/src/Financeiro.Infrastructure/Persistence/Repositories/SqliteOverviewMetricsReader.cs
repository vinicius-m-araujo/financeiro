using Financeiro.Application;

namespace Financeiro.Infrastructure;

public sealed class SqliteOverviewMetricsReader(FinanceiroDbContext dbContext) : IOverviewMetricsReader
{
    public int CountCreditCards() => dbContext.CreditCards.Count(card => card.IsArchived == 0);
    public int CountPurchasePlans() => dbContext.PurchasePlans.Count(plan => plan.Status == "planned");
}
