using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class InstallmentEndpoints
{
    public static void MapInstallmentEndpoints(this RouteGroupBuilder api)
    {
        var inst = api.MapGroup("/installments");
        inst.MapGet("/", (InstallmentService s) => Results.Ok(new { items = s.ListGroups() }));
        inst.MapPost("/", async (HttpRequest req, InstallmentService s) =>
        {
            var b = await ReadJsonAsync(req);
            var (group, txs) = s.CreatePurchase(
                GetStr(b, "description") ?? "",
                GetLong(b, "totalAmountCents") ?? 0,
                GetInt(b, "installmentCount") ?? 1,
                GetStr(b, "purchaseDate") ?? "",
                GetInt(b, "paidInstallmentsCount") ?? 0,
                GetLong(b, "creditCardId"),
                GetLong(b, "accountId"),
                GetLong(b, "categoryId"),
                GetStr(b, "firstCompetenceMonth"),
                "manual",
                GetStr(b, "notes"));
            return Results.Json(new { group, transactions = txs }, statusCode: 201);
        });
        inst.MapDelete("/{id:long}", (long id, InstallmentService s) => { s.DeleteGroup(id); return Results.NoContent(); });
    }
}
