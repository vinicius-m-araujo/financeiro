using Financeiro.Application;

namespace Financeiro.Api;

internal static class ProjectionEndpoints
{
    public static void MapProjectionEndpoints(this RouteGroupBuilder apiGroup)
    {
        apiGroup.MapGet("/projection", (HttpRequest request, ProjectionService projectionService) =>
        {
            var requestedMonths = int.TryParse(request.Query["months"], out var parsedMonths) ? parsedMonths : 6;
            var (startMonth, monthsCount, points) = projectionService.GetProjection(
                request.Query["startMonth"].FirstOrDefault(),
                requestedMonths);
            return Results.Ok(new { startMonth, months = monthsCount, points });
        });
    }
}
