using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Api;

internal static class HealthAndOverviewEndpoints
{
    public static void MapHealthAndOverviewEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/health", (IDatabaseHealthCheck healthCheck, IClock clock) =>
        {
            var ok = healthCheck.CanConnect();
            return Results.Json(
                new { status = ok ? "ok" : "error", database = ok ? "ok" : "error", timestamp = clock.NowIso() },
                statusCode: ok ? 200 : 503);
        });

        api.MapGet("/overview", (HttpRequest req, OverviewService service) =>
            Results.Ok(service.GetMonthlyOverview(req.Query["month"].FirstOrDefault())));
    }
}
