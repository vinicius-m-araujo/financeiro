using Financeiro.Application;

namespace Financeiro.Api;

internal static class InstallmentEndpoints
{
    public static void MapInstallmentEndpoints(this RouteGroupBuilder apiGroup)
    {
        var installmentsGroup = apiGroup.MapGroup("/installments");

        installmentsGroup.MapGet("/", (InstallmentService installmentService) =>
            Results.Ok(new { items = installmentService.ListGroups() }));

        installmentsGroup.MapPost("/", (CreateInstallmentPurchaseRequest request, InstallmentService installmentService) =>
        {
            var (group, transactions) = installmentService.CreatePurchase(
                request.Description ?? "",
                request.TotalAmountCents ?? 0,
                request.InstallmentCount ?? 1,
                request.PurchaseDate ?? "",
                request.PaidInstallmentsCount ?? 0,
                request.CreditCardId,
                request.AccountId,
                request.CategoryId,
                request.FirstCompetenceMonth,
                "manual",
                request.Notes);
            return Results.Json(new { group, transactions }, statusCode: 201);
        });

        installmentsGroup.MapDelete("/{id:long}", (long id, InstallmentService installmentService) =>
        {
            installmentService.DeleteGroup(id);
            return Results.NoContent();
        });
    }
}
