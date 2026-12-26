using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Api;

internal static class HealthAndOverviewEndpoints
{
    public static void MapHealthAndOverviewEndpoints(this RouteGroupBuilder apiGroup)
    {
        apiGroup.MapGet("/health", (IDatabaseHealthCheck healthCheck, IClock clock) =>
        {
            var isDatabaseHealthy = healthCheck.CanConnect();
            var statusLabel = isDatabaseHealthy ? "ok" : "error";
            return Results.Json(
                new { status = statusLabel, database = statusLabel, timestamp = clock.NowIso() },
                statusCode: isDatabaseHealthy ? 200 : 503);
        });

        apiGroup.MapGet("/overview", (HttpRequest request, OverviewService overviewService) =>
            Results.Ok(overviewService.GetMonthlyOverview(request.Query["month"].FirstOrDefault())));
    }
}
