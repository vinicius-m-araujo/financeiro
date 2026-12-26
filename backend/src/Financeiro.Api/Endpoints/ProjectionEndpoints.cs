using Financeiro.Application;

namespace Financeiro.Api;

internal static class ProjectionEndpoints
{
    public static void MapProjectionEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/projection", (HttpRequest req, ProjectionService s) =>
        {
            var months = int.TryParse(req.Query["months"], out var m) ? m : 6;
            var (startMonth, count, points) = s.GetProjection(req.Query["startMonth"].FirstOrDefault(), months);
            return Results.Ok(new { startMonth, months = count, points });
        });
    }
}
