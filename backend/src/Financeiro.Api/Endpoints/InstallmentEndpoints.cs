using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class InstallmentEndpoints
{
    public static void MapInstallmentEndpoints(this RouteGroupBuilder apiGroup)
    {
        var installmentsGroup = apiGroup.MapGroup("/installments");

        installmentsGroup.MapGet("/", (InstallmentService installmentService) =>
            Results.Ok(new { items = installmentService.ListGroups() }));

        installmentsGroup.MapPost("/", async (HttpRequest request, InstallmentService installmentService) =>
        {
            var body = await ReadJsonAsync(request);
            var (group, transactions) = installmentService.CreatePurchase(
                GetString(body, "description") ?? "",
                GetInt64(body, "totalAmountCents") ?? 0,
                GetInt32(body, "installmentCount") ?? 1,
                GetString(body, "purchaseDate") ?? "",
                GetInt32(body, "paidInstallmentsCount") ?? 0,
                GetInt64(body, "creditCardId"),
                GetInt64(body, "accountId"),
                GetInt64(body, "categoryId"),
                GetString(body, "firstCompetenceMonth"),
                "manual",
                GetString(body, "notes"));
            return Results.Json(new { group, transactions }, statusCode: 201);
        });

        installmentsGroup.MapDelete("/{id:long}", (long id, InstallmentService installmentService) =>
        {
            installmentService.DeleteGroup(id);
            return Results.NoContent();
        });
    }
}
