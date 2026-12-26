using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class SavingsBoxEndpoints
{
    public static void MapSavingsBoxEndpoints(this RouteGroupBuilder apiGroup)
    {
        var savingsBoxesGroup = apiGroup.MapGroup("/savings-boxes");

        savingsBoxesGroup.MapGet("/", (HttpRequest request, SavingsBoxService savingsBoxService) =>
        {
            var includeArchived = request.Query["includeArchived"] == "true";
            var (items, totalSavedCents, totalTargetCents) = savingsBoxService.List(includeArchived);
            return Results.Ok(new { items, totalSavedCents, totalTargetCents });
        });

        savingsBoxesGroup.MapPost("/", async (HttpRequest request, SavingsBoxService savingsBoxService) =>
        {
            var body = await ReadJsonAsync(request);
            var createdBox = savingsBoxService.Create(
                GetString(body, "name") ?? "",
                GetInt64(body, "targetAmountCents") ?? 0,
                GetInt64(body, "initialAmountCents") ?? 0,
                GetString(body, "targetMonth"),
                GetInt64(body, "monthlyContributionCents"),
                GetBoolean(body, "createRecurringExpense") ?? false,
                GetString(body, "color"),
                GetString(body, "notes"));
            return Results.Json(createdBox, statusCode: 201);
        });

        savingsBoxesGroup.MapPatch("/{id:long}", async (long id, HttpRequest request, SavingsBoxService savingsBoxService) =>
        {
            var body = await ReadJsonAsync(request);
            var updatedBox = savingsBoxService.Update(
                id,
                GetString(body, "name"),
                GetInt64(body, "targetAmountCents"),
                body.TryGetProperty("targetMonth", out _),
                GetString(body, "targetMonth"),
                GetString(body, "color"),
                body.TryGetProperty("notes", out _),
                GetString(body, "notes"),
                GetBoolean(body, "isArchived"));
            return Results.Ok(updatedBox);
        });

        savingsBoxesGroup.MapDelete("/{id:long}", (long id, SavingsBoxService savingsBoxService) =>
        {
            savingsBoxService.Delete(id);
            return Results.NoContent();
        });

        savingsBoxesGroup.MapGet("/{id:long}/movements", (long id, SavingsBoxService savingsBoxService) =>
            Results.Ok(new { items = savingsBoxService.ListMovements(id) }));

        savingsBoxesGroup.MapPost("/{id:long}/movements", async (long id, HttpRequest request, SavingsBoxService savingsBoxService) =>
        {
            var body = await ReadJsonAsync(request);
            var (box, movement) = savingsBoxService.RecordMovement(
                id,
                GetString(body, "type") ?? "deposit",
                GetInt64(body, "amountCents") ?? 0,
                GetString(body, "movementDate"),
                GetString(body, "notes"),
                GetBoolean(body, "createTransaction") ?? false);
            return Results.Json(new { box, movement }, statusCode: 201);
        });
    }
}
