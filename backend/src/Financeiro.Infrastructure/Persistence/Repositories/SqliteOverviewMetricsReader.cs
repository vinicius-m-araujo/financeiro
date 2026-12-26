using Financeiro.Application;

namespace Financeiro.Infrastructure;

public sealed class SqliteOverviewMetricsReader(FinanceiroDbContext db) : IOverviewMetricsReader
{
    public int CountCreditCards() => db.CreditCards.Count(c => c.IsArchived == 0);
    public int CountPurchasePlans() => db.PurchasePlans.Count(p => p.Status == "planned");
}
