using Financeiro.Application;
using Financeiro.Domain;
using Financeiro.Infrastructure;

namespace Financeiro.Api;

public sealed class TelegramBotBackgroundService(
    IServiceScopeFactory scopeFactory,
    AppEnv appEnv,
    TelegramSettingsReloadSignal reloadSignal,
    ILogger<TelegramBotBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var lastReloadVersion = -1;
        string activeToken = "";
        string activeChatIdsKey = "";
        HttpClient? telegramHttpClient = null;
        HttpClient? inboxHttpClient = null;
        HttpTelegramBotClient? telegramClient = null;
        ITelegramUpdateSource? inboxUpdateSource = null;
        var retryDelay = TimeSpan.FromSeconds(3);

        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                var currentVersion = reloadSignal.Version;
                EffectiveTelegramSettings effective;
                using (var settingsScope = scopeFactory.CreateScope())
                {
                    var settingsService = settingsScope.ServiceProvider.GetRequiredService<AppSettingsService>();
                    effective = settingsService.ResolveEffectiveTelegramSettings(SettingsEndpoints.ToEnvFallback(appEnv));
                }

                var chatIdsKey = string.Join(",", effective.AllowedChatIds);
                var settingsChanged = currentVersion != lastReloadVersion
                    || effective.BotToken != activeToken
                    || chatIdsKey != activeChatIdsKey;

                if (settingsChanged)
                {
                    lastReloadVersion = currentVersion;
                    activeToken = effective.BotToken;
                    activeChatIdsKey = chatIdsKey;

                    telegramHttpClient?.Dispose();
                    inboxHttpClient?.Dispose();
                    telegramHttpClient = null;
                    inboxHttpClient = null;
                    telegramClient = null;
                    inboxUpdateSource = null;

                    if (string.IsNullOrWhiteSpace(activeToken))
                    {
                        logger.LogInformation("Bot do Telegram aguardando configuração (env ou interface web).");
                    }
                    else
                    {
                        telegramHttpClient = new HttpClient { Timeout = TimeSpan.FromSeconds(effective.PollingTimeoutSec + 15) };
                        telegramClient = new HttpTelegramBotClient(telegramHttpClient, activeToken);

                        if (effective.Source == "env"
                            && !string.IsNullOrWhiteSpace(appEnv.TelegramInboxUrl)
                            && !string.IsNullOrWhiteSpace(appEnv.TelegramInboxSecret))
                        {
                            inboxHttpClient = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
                            inboxUpdateSource = new AppsScriptInboxClient(inboxHttpClient, appEnv.TelegramInboxUrl, appEnv.TelegramInboxSecret);
                        }

                        var modeLabel = inboxUpdateSource is not null ? "fila Google Apps Script" : "long polling direto";
                        logger.LogInformation(
                            effective.AllowedChatIds.Count > 0
                                ? "Bot do Telegram iniciado ({Mode}, origem={Source}) para {Count} chat(s) autorizado(s)."
                                : "Bot do Telegram iniciado ({Mode}, origem={Source}) sem chats autorizados. Use 'Detectar meu Chat ID' na interface.",
                            modeLabel,
                            effective.Source,
                            effective.AllowedChatIds.Count);
                    }
                }

                if (telegramClient is null)
                {
                    try { await Task.Delay(TimeSpan.FromSeconds(2), stoppingToken); }
                    catch (OperationCanceledException) { break; }
                    continue;
                }

                try
                {
                    using var scope = scopeFactory.CreateScope();
                    var serviceProvider = scope.ServiceProvider;
                    var telegramBot = new TelegramBotService(
                        telegramClient,
                        serviceProvider.GetRequiredService<TransactionService>(),
                        serviceProvider.GetRequiredService<InstallmentService>(),
                        serviceProvider.GetRequiredService<RecurrenceService>(),
                        serviceProvider.GetRequiredService<OverviewService>(),
                        serviceProvider.GetRequiredService<ICategoryReader>(),
                        serviceProvider.GetRequiredService<IAccountReader>(),
                        serviceProvider.GetRequiredService<ICreditCardReader>(),
                        serviceProvider.GetRequiredService<IClock>(),
                        new TelegramBotConfig(effective.AllowedChatIds, effective.PollingTimeoutSec),
                        serviceProvider.GetRequiredService<ITelegramStateRepository>(),
                        inboxUpdateSource);

                    await telegramBot.PollOnceAsync(stoppingToken);
                    retryDelay = TimeSpan.FromSeconds(3);

                    if (telegramBot.PollInterval.HasValue)
                        await Task.Delay(telegramBot.PollInterval.Value, stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception exception)
                {
                    logger.LogError(exception, "Erro ao buscar updates do Telegram.");
                    try { await Task.Delay(retryDelay, stoppingToken); }
                    catch (OperationCanceledException) { break; }
                    retryDelay = TimeSpan.FromSeconds(Math.Min(30, retryDelay.TotalSeconds * 2));
                }
            }
        }
        finally
        {
            telegramHttpClient?.Dispose();
            inboxHttpClient?.Dispose();
        }
    }
}
