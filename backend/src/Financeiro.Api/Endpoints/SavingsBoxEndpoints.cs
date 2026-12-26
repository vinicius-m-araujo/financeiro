using Financeiro.Application;

namespace Financeiro.Api;

internal static class SavingsBoxEndpoints
{
    public static void MapSavingsBoxEndpoints(this RouteGroupBuilder apiGroup)
    {
        var savingsBoxesGroup = apiGroup.MapGroup("/savings-boxes");

        savingsBoxesGroup.MapGet("/", (bool? includeArchived, SavingsBoxService savingsBoxService) =>
        {
            var (items, totalSavedCents, totalTargetCents) = savingsBoxService.List(includeArchived == true);
            return Results.Ok(new { items, totalSavedCents, totalTargetCents });
        });

        savingsBoxesGroup.MapPost("/", (CreateSavingsBoxRequest request, SavingsBoxService savingsBoxService) =>
        {
            var createdBox = savingsBoxService.Create(
                request.Name ?? "",
                request.TargetAmountCents ?? 0,
                request.InitialAmountCents ?? 0,
                request.TargetMonth,
                request.MonthlyContributionCents,
                request.CreateRecurringExpense ?? false,
                request.Color,
                request.Notes);
            return Results.Json(createdBox, statusCode: 201);
        });

        savingsBoxesGroup.MapPatch("/{id:long}", (long id, UpdateSavingsBoxRequest request, SavingsBoxService savingsBoxService) =>
        {
            var updatedBox = savingsBoxService.Update(
                id,
                request.Name,
                request.TargetAmountCents,
                request.TargetMonth.IsSpecified,
                request.TargetMonth.Value,
                request.Color,
                request.Notes.IsSpecified,
                request.Notes.Value,
                request.IsArchived);
            return Results.Ok(updatedBox);
        });

        savingsBoxesGroup.MapDelete("/{id:long}", (long id, SavingsBoxService savingsBoxService) =>
        {
            savingsBoxService.Delete(id);
            return Results.NoContent();
        });

        savingsBoxesGroup.MapGet("/{id:long}/movements", (long id, SavingsBoxService savingsBoxService) =>
            Results.Ok(new { items = savingsBoxService.ListMovements(id) }));

        savingsBoxesGroup.MapPost("/{id:long}/movements", (long id, RecordSavingsBoxMovementRequest request, SavingsBoxService savingsBoxService) =>
        {
            var (box, movement) = savingsBoxService.RecordMovement(
                id,
                request.Type ?? "deposit",
                request.AmountCents ?? 0,
                request.MovementDate,
                request.Notes,
                request.CreateTransaction ?? false);
            return Results.Json(new { box, movement }, statusCode: 201);
        });
    }
}
