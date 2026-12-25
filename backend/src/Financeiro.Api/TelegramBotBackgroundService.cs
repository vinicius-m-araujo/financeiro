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

        using var tgHttp = new HttpClient { Timeout = TimeSpan.FromSeconds(appEnv.TelegramPollingTimeoutSec + 15) };
        using var inboxHttp = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
        var tgClient = new HttpTelegramBotClient(tgHttp, appEnv.TelegramBotToken);
        ITelegramUpdateSource? inboxSource = !string.IsNullOrWhiteSpace(appEnv.TelegramInboxUrl) && !string.IsNullOrWhiteSpace(appEnv.TelegramInboxSecret)
            ? new AppsScriptInboxClient(inboxHttp, appEnv.TelegramInboxUrl, appEnv.TelegramInboxSecret)
            : null;

        var modeLabel = inboxSource is not null ? "fila Google Apps Script" : "long polling direto";
        logger.LogInformation(
            appEnv.TelegramAllowedChatIds.Count > 0
                ? "Bot do Telegram iniciado ({Mode} ativo para {Count} chat(s) autorizado(s))."
                : "Bot do Telegram iniciado ({Mode}) sem TELEGRAM_ALLOWED_CHAT_IDS. Envie /start ao bot para descobrir seu chat_id.",
            modeLabel, appEnv.TelegramAllowedChatIds.Count);

        var backoff = TimeSpan.FromSeconds(3);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var sp = scope.ServiceProvider;
                var bot = new TelegramBotService(
                    tgClient,
                    sp.GetRequiredService<TransactionService>(),
                    sp.GetRequiredService<InstallmentService>(),
                    sp.GetRequiredService<RecurrenceService>(),
                    sp.GetRequiredService<OverviewService>(),
                    sp.GetRequiredService<ICategoryReader>(),
                    sp.GetRequiredService<IAccountReader>(),
                    sp.GetRequiredService<ICreditCardReader>(),
                    sp.GetRequiredService<IClock>(),
                    new TelegramBotConfig(appEnv.TelegramAllowedChatIds, appEnv.TelegramPollingTimeoutSec),
                    sp.GetRequiredService<ITelegramStateRepository>(),
                    inboxSource);

                await bot.PollOnceAsync(stoppingToken);
                backoff = TimeSpan.FromSeconds(3);

                if (bot.PollInterval.HasValue)
                    await Task.Delay(bot.PollInterval.Value, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Erro ao buscar updates do Telegram.");
                try { await Task.Delay(backoff, stoppingToken); }
                catch (OperationCanceledException) { break; }
                backoff = TimeSpan.FromSeconds(Math.Min(30, backoff.TotalSeconds * 2));
            }
        }
    }
}
