namespace Financeiro.Application;

public interface IOverviewMetricsReader
{
    int CountCreditCards();
    int CountPurchasePlans();
}

public interface IDatabaseHealthCheck
{
    bool CanConnect();
}
