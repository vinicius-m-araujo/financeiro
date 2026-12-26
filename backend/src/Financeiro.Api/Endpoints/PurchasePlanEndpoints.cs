using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class PurchasePlanEndpoints
{
    public static void MapPurchasePlanEndpoints(this RouteGroupBuilder apiGroup)
    {
        var purchasePlansGroup = apiGroup.MapGroup("/purchase-plans");

        purchasePlansGroup.MapGet("/", (PurchasePlanService purchasePlanService) =>
            Results.Ok(new { items = purchasePlanService.List() }));

        purchasePlansGroup.MapPost("/", async (HttpRequest request, PurchasePlanService purchasePlanService) =>
        {
            var body = await ReadJsonAsync(request);
            var createdPlan = purchasePlanService.Create(
                GetString(body, "name") ?? "",
                GetInt64(body, "estimatedAmountCents") ?? 0,
                GetInt32(body, "installmentCount") ?? 1,
                GetString(body, "plannedStartMonth") ?? "",
                GetInt64(body, "creditCardId"),
                GetInt64(body, "categoryId"),
                GetString(body, "priority") ?? "medium",
                GetBoolean(body, "isSimulated") ?? true,
                GetString(body, "notes"));
            return Results.Json(createdPlan, statusCode: 201);
        });

        purchasePlansGroup.MapPatch("/{id:long}", async (long id, HttpRequest request, PurchasePlanService purchasePlanService) =>
        {
            var body = await ReadJsonAsync(request);
            var updatedPlan = purchasePlanService.Update(
                id,
                GetString(body, "name"),
                GetInt64(body, "estimatedAmountCents"),
                GetInt32(body, "installmentCount"),
                body.TryGetProperty("creditCardId", out _),
                GetInt64(body, "creditCardId"),
                body.TryGetProperty("categoryId", out _),
                GetInt64(body, "categoryId"),
                GetString(body, "plannedStartMonth"),
                GetString(body, "priority"),
                GetBoolean(body, "isSimulated"),
                GetString(body, "status"),
                body.TryGetProperty("notes", out _),
                GetString(body, "notes"));
            return Results.Ok(updatedPlan);
        });

        purchasePlansGroup.MapPost("/{id:long}/convert", async (HttpRequest request, long id, PurchasePlanService purchasePlanService) =>
        {
            var body = await ReadJsonAsync(request);
            var (plan, created) = purchasePlanService.ConvertToPurchase(
                id,
                GetString(body, "purchaseDate"),
                GetString(body, "firstCompetenceMonth"));
            return Results.Json(new { plan, created }, statusCode: 201);
        });

        purchasePlansGroup.MapDelete("/{id:long}", (long id, PurchasePlanService purchasePlanService) =>
        {
            purchasePlanService.Delete(id);
            return Results.NoContent();
        });
    }
}
