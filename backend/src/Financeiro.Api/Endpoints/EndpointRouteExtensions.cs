namespace Financeiro.Api;

public static class EndpointRouteExtensions
{
    public static void MapFinanceiroEndpoints(this WebApplication app)
    {
        var api = app.MapGroup("/api");

        api.MapHealthAndOverviewEndpoints();
        api.MapCategoryEndpoints();
        api.MapAccountEndpoints();
        api.MapCreditCardEndpoints();
        api.MapInstallmentEndpoints();
        api.MapRecurrenceEndpoints();
        api.MapProjectionEndpoints();
        api.MapPurchasePlanEndpoints();
        api.MapSavingsBoxEndpoints();
        api.MapAnnualGoalEndpoints();
        api.MapSettingsEndpoints();
        api.MapTransactionEndpoints();
        api.MapImportExportEndpoints();
    }
}
