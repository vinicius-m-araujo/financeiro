using Financeiro.Application;
using Financeiro.Infrastructure;
using Xunit;

namespace Financeiro.Tests.Integration;

public sealed class TelegramBotIntegrationTests
{
    private sealed class FakeTelegramClient : ITelegramBotClient
    {
        public List<(string ChatId, string Text, TelegramSendOptions? Options)> Sent { get; } = [];
        public List<(string ChatId, long MsgId, string Text, TelegramSendOptions? Options)> Edited { get; } = [];
        public List<string> Answers { get; } = [];

        public Task<List<TelegramUpdate>> GetUpdatesAsync(long? offset, int timeoutSec, CancellationToken ct) => Task.FromResult<List<TelegramUpdate>>([]);

        public Task<long> SendMessageAsync(string chatId, string text, TelegramSendOptions? options, CancellationToken ct)
        {
            Sent.Add((chatId, text, options));
            return Task.FromResult((long)Sent.Count);
        }

        public Task AnswerCallbackQueryAsync(string callbackQueryId, string? text, CancellationToken ct)
        {
            Answers.Add(text ?? "");
            return Task.CompletedTask;
        }

        public Task EditMessageTextAsync(string chatId, long messageId, string text, TelegramSendOptions? options, CancellationToken ct)
        {
            Edited.Add((chatId, messageId, text, options));
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task TelegramBot_CardWizardAndDeduplication_WorkEndToEnd()
    {
        using var db = SqliteTestFactory.CreateInMemoryDb(out var conn);
        using var _ = conn;
        var clock = new FixedClock("2026-12-25");

        var catRepo = new SqliteCategoryRepository(db);
        var accRepo = new SqliteAccountRepository(db);
        var cardRepo = new SqliteCreditCardRepository(db);
        var txRepo = new SqliteTransactionRepository(db);
        var instRepo = new SqliteInstallmentRepository(db);
        var recRepo = new SqliteRecurrenceRepository(db);
        var metrics = new SqliteOverviewMetricsReader(db);
        var stateRepo = new SqliteTelegramStateRepository(db);

        var card = cardRepo.Create("Nubank", 5, 7, 700000, "#8b5cf6");
        var recService = new RecurrenceService(recRepo, txRepo, catRepo, accRepo, cardRepo);
        var instService = new InstallmentService(instRepo, cardRepo, catRepo, accRepo);
        var txService = new TransactionService(txRepo, catRepo, accRepo, cardRepo, recService, recRepo, recRepo);
        var overviewService = new OverviewService(txRepo, catRepo, metrics, clock, recService);
        var fakeClient = new FakeTelegramClient();

        var bot = new TelegramBotService(
            fakeClient, txService, instService, recService, overviewService,
            catRepo, accRepo, cardRepo, clock, new TelegramBotConfig(["123"]), stateRepo);

        var update = new TelegramUpdate(1, new TelegramMessage(50, new TelegramChat(123), null, "uber 24,50 nubank"), null);
        await bot.HandleUpdateAsync(update);
        await bot.HandleUpdateAsync(update); // duplicata deve ser ignorada

        var txs = txRepo.ListByFilter(new TransactionFilter("2027-01"));
        Assert.Single(txs);
        Assert.Equal(card.Id, txs[0].CreditCardId);
        Assert.Equal("pending", txs[0].Status);
        Assert.Equal(50, fakeClient.Sent[0].Options?.ReplyToMessageId);

        // Etapa 1 -> clique Pendente -> mostra Esse mês / Mês que vem
        await bot.HandleUpdateAsync(new TelegramUpdate(2, null, new TelegramCallbackQuery("cb1", $"status:tx:{txs[0].Id}:pending", new TelegramMessage(1, new TelegramChat(123), null, null))));
        Assert.Contains(fakeClient.Edited[0].Options!.ReplyMarkup!.InlineKeyboard.SelectMany(r => r), b => b.CallbackData.StartsWith("month:tx:"));

        // Etapa 2 -> escolhe 2026-12 -> mostra Categorias
        await bot.HandleUpdateAsync(new TelegramUpdate(3, null, new TelegramCallbackQuery("cb2", $"month:tx:{txs[0].Id}:2026-12", new TelegramMessage(1, new TelegramChat(123), null, null))));
        Assert.Equal("2026-12", txRepo.FindById(txs[0].Id)!.CompetenceMonth);

        // Etapa 3 -> escolhe categoria -> remove botões e mostra saúde financeira
        var firstCat = catRepo.List().First(c => c.Type is "expense" or "both");
        await bot.HandleUpdateAsync(new TelegramUpdate(4, null, new TelegramCallbackQuery("cb3", $"cat:tx:{txs[0].Id}:{firstCat.Id}", new TelegramMessage(1, new TelegramChat(123), null, null))));
        Assert.Null(fakeClient.Edited[2].Options);
        Assert.Contains("Saúde financeira (2026-12)", fakeClient.Edited[2].Text);
    }
}
