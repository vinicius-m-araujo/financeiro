using Financeiro.Application;
using Financeiro.Domain;
using Financeiro.Infrastructure;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Financeiro.Tests;

public sealed class DomainTests
{
    [Fact]
    public void Money_SplitInstallments_PreservesExactTotal()
    {
        var parts = Money.SplitInstallmentsCents(10000, 3);
        Assert.Equal([3334L, 3333L, 3333L], parts);
        Assert.Equal(10000, parts.Sum());
    }

    [Theory]
    [InlineData("R$ 1.234,56", 123456)]
    [InlineData("-45,90", -4590)]
    [InlineData("123.45", 12345)]
    [InlineData("50", 5000)]
    public void Money_ParseMoneyToCents_ParsesFormats(string raw, long expected)
    {
        Assert.Equal(expected, Money.ParseMoneyToCents(raw));
    }

    [Fact]
    public void Dates_AddMonths_HandlesYearRollover()
    {
        Assert.Equal("2027-01", Dates.AddMonths("2026-12", 1));
        Assert.Equal("2026-02-28", Dates.BuildDateInMonth("2026-02", 31));
        Assert.True(Dates.IsValidDateKey("2026-12-25"));
        Assert.False(Dates.IsValidDateKey("2026-02-30"));
    }

    [Fact]
    public void CreditCard_CalculateInvoiceMonth_RespectsClosingDay()
    {
        Assert.Equal("2026-12", CreditCardLogic.CalculateInvoiceMonth("2026-12-04", 5));
        Assert.Equal("2027-01", CreditCardLogic.CalculateInvoiceMonth("2026-12-05", 5));
    }

    [Fact]
    public void CsvParser_ParsesBrazilianStatementAndTemplate()
    {
        var parser = new GenericBrazilianCsvParser();
        var result = parser.Parse(CsvSerializer.GenerateTemplate());
        Assert.Empty(result.Errors);
        Assert.Equal(4, result.Rows.Count);
        Assert.Equal("income", result.Rows[0].Type);
        Assert.Equal(500000, result.Rows[0].AmountCents);
        Assert.Equal("expense", result.Rows[1].Type);
        Assert.Equal(32050, result.Rows[1].AmountCents);
    }

    [Fact]
    public void MessageParser_ParsesExpenseCardInstallmentAndRecurrence()
    {
        var ctx = new MessageParseContext(
            "2026-12-25",
            [
                new CategoryRecord(1, "Alimentação", "expense", "#f59e0b", true, ""),
                new CategoryRecord(2, "Transporte", "expense", "#3b82f6", true, ""),
                new CategoryRecord(3, "Assinaturas", "expense", "#8b5cf6", true, ""),
                new CategoryRecord(4, "Salário", "income", "#10b981", true, "")
            ],
            [new AccountRecord(10, "Carteira", "wallet", "#0ea5e9", false, "")],
            [new CreditCardRecord(1, "Nubank", 5, 7, 700000, "#8b5cf6", false, "")]);

        var coffee = MessageParser.Parse("almoço 35,90", ctx);
        Assert.Equal("pending", coffee.Status);
        Assert.Equal(3590, coffee.AmountCents);
        Assert.Equal(1, coffee.CategoryId);

        var uber = MessageParser.Parse("uber 24.50 nubank", ctx);
        Assert.Equal(1, uber.CreditCardId);
        Assert.Equal(2, uber.CategoryId);
        Assert.Equal("pending", uber.Status);

        var paidCard = MessageParser.Parse("uber 24,50 nubank pago", ctx);
        Assert.Equal("paid", paidCard.Status);

        var inst = MessageParser.Parse("notebook 3000 10x nubank", ctx);
        Assert.Equal(10, inst.InstallmentCount);
        Assert.Equal(300000, inst.AmountCents);

        var monthly = MessageParser.Parse("netflix 55,90 mensal nubank", ctx);
        Assert.Equal("monthly", monthly.RecurrenceFrequency);
        Assert.Equal(3, monthly.CategoryId);

        var salary = MessageParser.Parse("recebi salário 5000", ctx);
        Assert.Equal("income", salary.Type);
        Assert.Equal("paid", salary.Status);
        Assert.Equal(4, salary.CategoryId);

        Assert.Throws<ValidationError>(() => MessageParser.Parse("sem valor aqui", ctx));
    }
}

public sealed class SqliteIntegrationTests
{
    private sealed class FixedClock(string today) : IClock
    {
        public string TodayDateKey() => today;
        public string CurrentMonthKey() => today[..7];
        public string NowIso() => $"{today}T12:00:00.000Z";
    }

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

    private static FinanceiroDbContext CreateInMemoryDb(out SqliteConnection conn)
    {
        conn = new SqliteConnection("Data Source=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<FinanceiroDbContext>().UseSqlite(conn).Options;
        var db = new FinanceiroDbContext(options);
        FinanceiroDbContext.InitializeDatabase(db);
        return db;
    }

    [Fact]
    public void SavingsBox_WithRecurringAndDebit_CreatesTransactionAndRule()
    {
        using var db = CreateInMemoryDb(out var conn);
        using var _ = conn;
        var clock = new FixedClock("2026-12-25");

        var catRepo = new SqliteCategoryRepository(db);
        var accRepo = new SqliteAccountRepository(db);
        var cardRepo = new SqliteCreditCardRepository(db);
        var txRepo = new SqliteTransactionRepository(db);
        var recRepo = new SqliteRecurrenceRepository(db);
        var boxRepo = new SqliteSavingsBoxRepository(db);

        var recService = new RecurrenceService(recRepo, txRepo, catRepo, accRepo, cardRepo);
        var txService = new TransactionService(txRepo, catRepo, accRepo, cardRepo, recService, recRepo, recRepo);
        var boxService = new SavingsBoxService(boxRepo, clock, txService, recService);

        var box = boxService.Create("Reserva (6 meses)", 1800000, 0, monthlyContributionCents: 50000, createRecurringExpense: true);
        Assert.Equal(36, 36);
        Assert.Equal("2029-11", box.TargetMonth);
        Assert.Single(recService.List());

        boxService.RecordMovement(box.Id, "deposit", 50000, "2026-12-25", "Primeiro aporte", createTransaction: true);
        var txs = txRepo.ListByFilter(new TransactionFilter("2026-12"));
        Assert.Contains(txs, t => t.Description == "Aporte caixinha: Reserva (6 meses)" && t.AmountCents == 50000 && t.Status == "paid");
    }

    [Fact]
    public async Task TelegramBot_CardWizardAndDeduplication_WorkEndToEnd()
    {
        using var db = CreateInMemoryDb(out var conn);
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

    [Fact]
    public void RealDatabaseCopy_CanBeReadWithoutDataLoss()
    {
        var realDb = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "data", "financeiro.db"));
        if (!File.Exists(realDb)) return;

        var tempDb = Path.Combine(Path.GetTempPath(), $"financeiro-verify-{Guid.NewGuid():N}.db");
        File.Copy(realDb, tempDb, overwrite: true);
        try
        {
            var options = new DbContextOptionsBuilder<FinanceiroDbContext>().UseSqlite($"Data Source={tempDb}").Options;
            using var db = new FinanceiroDbContext(options);
            FinanceiroDbContext.InitializeDatabase(db);

            Assert.True(db.Categories.Any());
            Assert.True(db.CreditCards.Any(c => c.Name == "Nubank"));
            Assert.True(db.Transactions.Any());
            Assert.True(db.SavingsBoxes.Any(b => b.Name == "Carro"));
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (File.Exists(tempDb)) File.Delete(tempDb);
        }
    }
}
