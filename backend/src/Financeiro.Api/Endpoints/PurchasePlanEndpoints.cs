using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class PurchasePlanEndpoints
{
    public static void MapPurchasePlanEndpoints(this RouteGroupBuilder api)
    {
        var plans = api.MapGroup("/purchase-plans");
        plans.MapGet("/", (PurchasePlanService s) => Results.Ok(new { items = s.List() }));
        plans.MapPost("/", async (HttpRequest req, PurchasePlanService s) =>
        {
            var b = await ReadJsonAsync(req);
            var created = s.Create(
                GetStr(b, "name") ?? "",
                GetLong(b, "estimatedAmountCents") ?? 0,
                GetInt(b, "installmentCount") ?? 1,
                GetStr(b, "plannedStartMonth") ?? "",
                GetLong(b, "creditCardId"),
                GetLong(b, "categoryId"),
                GetStr(b, "priority") ?? "medium",
                GetBool(b, "isSimulated") ?? true,
                GetStr(b, "notes"));
            return Results.Json(created, statusCode: 201);
        });
        plans.MapPatch("/{id:long}", async (long id, HttpRequest req, PurchasePlanService s) =>
        {
            var b = await ReadJsonAsync(req);
            return Results.Ok(s.Update(
                id,
                GetStr(b, "name"),
                GetLong(b, "estimatedAmountCents"),
                GetInt(b, "installmentCount"),
                b.TryGetProperty("creditCardId", out _),
                GetLong(b, "creditCardId"),
                b.TryGetProperty("categoryId", out _),
                GetLong(b, "categoryId"),
                GetStr(b, "plannedStartMonth"),
                GetStr(b, "priority"),
                GetBool(b, "isSimulated"),
                GetStr(b, "status"),
                b.TryGetProperty("notes", out _),
                GetStr(b, "notes")));
        });
        plans.MapPost("/{id:long}/convert", async (HttpRequest req, long id, PurchasePlanService s) =>
        {
            var b = await ReadJsonAsync(req);
            var (plan, created) = s.ConvertToPurchase(id, GetStr(b, "purchaseDate"), GetStr(b, "firstCompetenceMonth"));
            return Results.Json(new { plan, created }, statusCode: 201);
        });
        plans.MapDelete("/{id:long}", (long id, PurchasePlanService s) => { s.Delete(id); return Results.NoContent(); });
    }
}
