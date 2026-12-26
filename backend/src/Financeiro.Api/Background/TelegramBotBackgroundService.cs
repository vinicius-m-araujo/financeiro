using Financeiro.Application;
using Financeiro.Domain;
using Financeiro.Infrastructure;

namespace Financeiro.Api;

public sealed class TelegramBotBackgroundService(
    IServiceScopeFactory scopeFactory,
    AppEnv appEnv,
    ILogger<TelegramBotBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (string.IsNullOrWhiteSpace(appEnv.TelegramBotToken))
        {
            logger.LogInformation("Bot do Telegram desativado (TELEGRAM_BOT_TOKEN não configurado).");
            return;
        }

        using var telegramHttpClient = new HttpClient { Timeout = TimeSpan.FromSeconds(appEnv.TelegramPollingTimeoutSec + 15) };
        using var inboxHttpClient = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
        var telegramClient = new HttpTelegramBotClient(telegramHttpClient, appEnv.TelegramBotToken);
        ITelegramUpdateSource? inboxUpdateSource = !string.IsNullOrWhiteSpace(appEnv.TelegramInboxUrl) && !string.IsNullOrWhiteSpace(appEnv.TelegramInboxSecret)
            ? new AppsScriptInboxClient(inboxHttpClient, appEnv.TelegramInboxUrl, appEnv.TelegramInboxSecret)
            : null;

        var modeLabel = inboxUpdateSource is not null ? "fila Google Apps Script" : "long polling direto";
        logger.LogInformation(
            appEnv.TelegramAllowedChatIds.Count > 0
                ? "Bot do Telegram iniciado ({Mode} ativo para {Count} chat(s) autorizado(s))."
                : "Bot do Telegram iniciado ({Mode}) sem TELEGRAM_ALLOWED_CHAT_IDS. Envie /start ao bot para descobrir seu chat_id.",
            modeLabel, appEnv.TelegramAllowedChatIds.Count);

        var retryDelay = TimeSpan.FromSeconds(3);
        while (!stoppingToken.IsCancellationRequested)
        {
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
                    new TelegramBotConfig(appEnv.TelegramAllowedChatIds, appEnv.TelegramPollingTimeoutSec),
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
}
