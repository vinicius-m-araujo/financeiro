using Financeiro.Application;

namespace Financeiro.Api;

internal static class PurchasePlanEndpoints
{
    public static void MapPurchasePlanEndpoints(this RouteGroupBuilder apiGroup)
    {
        var purchasePlansGroup = apiGroup.MapGroup("/purchase-plans");

        purchasePlansGroup.MapGet("/", (PurchasePlanService purchasePlanService) =>
            Results.Ok(new { items = purchasePlanService.List() }));

        purchasePlansGroup.MapPost("/", (CreatePurchasePlanRequest request, PurchasePlanService purchasePlanService) =>
        {
            var createdPlan = purchasePlanService.Create(
                request.Name ?? "",
                request.EstimatedAmountCents ?? 0,
                request.InstallmentCount ?? 1,
                request.PlannedStartMonth ?? "",
                request.CreditCardId,
                request.CategoryId,
                request.Priority ?? "medium",
                request.IsSimulated ?? true,
                request.Notes);
            return Results.Json(createdPlan, statusCode: 201);
        });

        purchasePlansGroup.MapPatch("/{id:long}", (long id, UpdatePurchasePlanRequest request, PurchasePlanService purchasePlanService) =>
        {
            var updatedPlan = purchasePlanService.Update(
                id,
                request.Name,
                request.EstimatedAmountCents,
                request.InstallmentCount,
                request.CreditCardId.IsSpecified,
                request.CreditCardId.Value,
                request.CategoryId.IsSpecified,
                request.CategoryId.Value,
                request.PlannedStartMonth,
                request.Priority,
                request.IsSimulated,
                request.Status,
                request.Notes.IsSpecified,
                request.Notes.Value);
            return Results.Ok(updatedPlan);
        });

        purchasePlansGroup.MapPost("/{id:long}/convert", (long id, ConvertPurchasePlanRequest? request, PurchasePlanService purchasePlanService) =>
        {
            var (plan, created) = purchasePlanService.ConvertToPurchase(
                id,
                request?.PurchaseDate,
                request?.FirstCompetenceMonth);
            return Results.Json(new { plan, created }, statusCode: 201);
        });

        purchasePlansGroup.MapDelete("/{id:long}", (long id, PurchasePlanService purchasePlanService) =>
        {
            purchasePlanService.Delete(id);
            return Results.NoContent();
        });
    }
}
