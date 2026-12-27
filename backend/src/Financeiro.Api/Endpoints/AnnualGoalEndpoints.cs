using Financeiro.Application;

namespace Financeiro.Api;

internal static class AnnualGoalEndpoints
{
    public static void MapAnnualGoalEndpoints(this RouteGroupBuilder apiGroup)
    {
        var group = apiGroup.MapGroup("/annual-goals");

        group.MapGet("/", (int? year, string? owner, AnnualGoalService service) =>
        {
            var (resolvedYear, items, totalCount, completedCount, overallProgressPercent) =
                service.List(year, owner);
            return Results.Ok(new
            {
                year = resolvedYear,
                items,
                totalCount,
                completedCount,
                overallProgressPercent
            });
        });

        group.MapPost("/", (CreateAnnualGoalRequest request, AnnualGoalService service) =>
        {
            var created = service.Create(
                request.Year,
                request.Title ?? "",
                request.Owner,
                request.Category,
                request.GoalType,
                request.CurrentValue ?? 0,
                request.TargetValue ?? 1,
                request.Unit,
                request.TargetDate,
                request.Notes,
                request.InitialValue);
            return Results.Json(created, statusCode: 201);
        });

        group.MapPatch("/{id:long}", (long id, UpdateAnnualGoalRequest request, AnnualGoalService service) =>
        {
            var updated = service.Update(
                id,
                request.Year,
                request.Title,
                request.Owner,
                request.Category,
                request.CurrentValue,
                request.TargetValue,
                request.Unit.IsSpecified,
                request.Unit.Value,
                request.TargetDate.IsSpecified,
                request.TargetDate.Value,
                request.Notes.IsSpecified,
                request.Notes.Value,
                request.IsCompleted,
                request.InitialValue.IsSpecified,
                request.InitialValue.Value);
            return Results.Ok(updated);
        });

        group.MapDelete("/{id:long}", (long id, AnnualGoalService service) =>
        {
            service.Delete(id);
            return Results.NoContent();
        });

        group.MapGet("/{id:long}/checkins", (long id, AnnualGoalService service) =>
            Results.Ok(new { items = service.ListCheckins(id) }));

        group.MapPost("/{id:long}/checkins", (long id, RecordAnnualGoalCheckinRequest request, AnnualGoalService service) =>
        {
            var (goal, checkin) = service.RecordCheckin(
                id,
                request.Value ?? 0,
                request.CheckinDate,
                request.Notes);
            return Results.Json(new { goal, checkin }, statusCode: 201);
        });
    }
}
