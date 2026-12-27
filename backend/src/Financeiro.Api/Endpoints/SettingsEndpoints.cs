using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Api;

public sealed record UpdateAnnualPlanSettingsRequest(
    string? Mode,
    string? CoupleLabel,
    string? Person1Label,
    string? Person2Label);

public sealed record UpdateTelegramSettingsRequest(
    string? BotToken,
    bool? ClearToken,
    List<string>? AllowedChatIds);

public sealed record TelegramTokenProbeRequest(string? BotToken);

public sealed class TelegramSettingsReloadSignal
{
    private volatile int _version;
    public int Version => _version;
    public void NotifyChanged() => Interlocked.Increment(ref _version);
}

internal static class SettingsEndpoints
{
    public static void MapSettingsEndpoints(this RouteGroupBuilder apiGroup)
    {
        var group = apiGroup.MapGroup("/settings");

        group.MapGet("/annual-plan", (AppSettingsService settingsService) =>
            Results.Ok(settingsService.GetAnnualPlanSettings()));

        group.MapPut("/annual-plan", (UpdateAnnualPlanSettingsRequest request, AppSettingsService settingsService) =>
            Results.Ok(settingsService.UpdateAnnualPlanSettings(
                request.Mode,
                request.CoupleLabel,
                request.Person1Label,
                request.Person2Label)));

        group.MapGet("/telegram", (AppSettingsService settingsService, AppEnv appEnv) =>
            Results.Ok(settingsService.GetTelegramPublicSettings(ToEnvFallback(appEnv))));

        group.MapPut("/telegram", (
            UpdateTelegramSettingsRequest request,
            AppSettingsService settingsService,
            AppEnv appEnv,
            TelegramSettingsReloadSignal reloadSignal) =>
        {
            var result = settingsService.UpdateTelegramSettings(
                ToEnvFallback(appEnv),
                request.BotToken,
                request.ClearToken ?? false,
                request.AllowedChatIds);
            reloadSignal.NotifyChanged();
            return Results.Ok(result);
        });

        group.MapPost("/telegram/test", async (
            TelegramTokenProbeRequest request,
            AppSettingsService settingsService,
            ITelegramSettingsProbe probe,
            AppEnv appEnv,
            CancellationToken cancellationToken) =>
        {
            var token = settingsService.ResolveTokenForProbe(ToEnvFallback(appEnv), request.BotToken);
            var bot = await probe.TestTokenAsync(token, cancellationToken);
            return Results.Ok(bot);
        });

        group.MapPost("/telegram/detect-chat", async (
            TelegramTokenProbeRequest request,
            AppSettingsService settingsService,
            ITelegramSettingsProbe probe,
            AppEnv appEnv,
            CancellationToken cancellationToken) =>
        {
            var token = settingsService.ResolveTokenForProbe(ToEnvFallback(appEnv), request.BotToken);
            var chats = await probe.DetectRecentChatsAsync(token, cancellationToken);
            return Results.Ok(new { items = chats });
        });
    }

    internal static TelegramEnvFallback ToEnvFallback(AppEnv appEnv) =>
        new(appEnv.TelegramBotToken, appEnv.TelegramAllowedChatIds, appEnv.TelegramPollingTimeoutSec);
}
