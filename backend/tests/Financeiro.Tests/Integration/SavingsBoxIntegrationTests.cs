using Financeiro.Application;
using Financeiro.Infrastructure;
using Xunit;

namespace Financeiro.Tests.Integration;

public sealed class SavingsBoxIntegrationTests
{
    [Fact]
    public void SavingsBox_WithRecurringAndDebit_CreatesTransactionAndRule()
    {
        using var db = SqliteTestFactory.CreateInMemoryDb(out var conn);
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
        Assert.Equal("2029-11", box.TargetMonth);
        Assert.Single(recService.List());

        boxService.RecordMovement(box.Id, "deposit", 50000, "2026-12-25", "Primeiro aporte", createTransaction: true);
        var txs = txRepo.ListByFilter(new TransactionFilter("2026-12"));
        Assert.Contains(txs, t => t.Description == "Aporte caixinha: Reserva (6 meses)" && t.AmountCents == 50000 && t.Status == "paid");
    }
}
