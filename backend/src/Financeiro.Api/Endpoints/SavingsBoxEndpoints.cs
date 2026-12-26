using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class SavingsBoxEndpoints
{
    public static void MapSavingsBoxEndpoints(this RouteGroupBuilder api)
    {
        var boxes = api.MapGroup("/savings-boxes");
        boxes.MapGet("/", (HttpRequest req, SavingsBoxService s) =>
        {
            var (items, totalSaved, totalTarget) = s.List(req.Query["includeArchived"] == "true");
            return Results.Ok(new { items, totalSavedCents = totalSaved, totalTargetCents = totalTarget });
        });
        boxes.MapPost("/", async (HttpRequest req, SavingsBoxService s) =>
        {
            var b = await ReadJsonAsync(req);
            var created = s.Create(
                GetStr(b, "name") ?? "",
                GetLong(b, "targetAmountCents") ?? 0,
                GetLong(b, "initialAmountCents") ?? 0,
                GetStr(b, "targetMonth"),
                GetLong(b, "monthlyContributionCents"),
                GetBool(b, "createRecurringExpense") ?? false,
                GetStr(b, "color"),
                GetStr(b, "notes"));
            return Results.Json(created, statusCode: 201);
        });
        boxes.MapPatch("/{id:long}", async (long id, HttpRequest req, SavingsBoxService s) =>
        {
            var b = await ReadJsonAsync(req);
            return Results.Ok(s.Update(
                id,
                GetStr(b, "name"),
                GetLong(b, "targetAmountCents"),
                b.TryGetProperty("targetMonth", out _),
                GetStr(b, "targetMonth"),
                GetStr(b, "color"),
                b.TryGetProperty("notes", out _),
                GetStr(b, "notes"),
                GetBool(b, "isArchived")));
        });
        boxes.MapDelete("/{id:long}", (long id, SavingsBoxService s) => { s.Delete(id); return Results.NoContent(); });
        boxes.MapGet("/{id:long}/movements", (long id, SavingsBoxService s) => Results.Ok(new { items = s.ListMovements(id) }));
        boxes.MapPost("/{id:long}/movements", async (long id, HttpRequest req, SavingsBoxService s) =>
        {
            var b = await ReadJsonAsync(req);
            var (box, mov) = s.RecordMovement(
                id,
                GetStr(b, "type") ?? "deposit",
                GetLong(b, "amountCents") ?? 0,
                GetStr(b, "movementDate"),
                GetStr(b, "notes"),
                GetBool(b, "createTransaction") ?? false);
            return Results.Json(new { box, movement = mov }, statusCode: 201);
        });
    }
}
