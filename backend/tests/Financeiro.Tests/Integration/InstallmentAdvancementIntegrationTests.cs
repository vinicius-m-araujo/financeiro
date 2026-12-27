using Financeiro.Application;
using Financeiro.Infrastructure;
using Xunit;

namespace Financeiro.Tests.Integration;

public sealed class InstallmentAdvancementIntegrationTests
{
    [Fact]
    public void AdvanceInstallments_AndSuggestions_UpdateOverviewAndRemainingBalance()
    {
        using var db = SqliteTestFactory.CreateInMemoryDb(out var conn);
        using var _ = conn;
        var clock = new FixedClock("2026-12-26");

        var catRepo = new SqliteCategoryRepository(db);
        var accRepo = new SqliteAccountRepository(db);
        var cardRepo = new SqliteCreditCardRepository(db);
        var txRepo = new SqliteTransactionRepository(db);
        var instRepo = new SqliteInstallmentRepository(db);
        var metricsReader = new SqliteOverviewMetricsReader(db);

        var instService = new InstallmentService(instRepo, cardRepo, catRepo, accRepo, txRepo, clock);
        var overviewService = new OverviewService(txRepo, catRepo, metricsReader, clock);

        // Income paid in 2026-12: R$ 2.000,00
        txRepo.Create(new CreateTransactionData("Salário", "income", 200000, "2026-12-05", "2026-12", "paid"));

        // Installment purchase: 4x R$ 200,00 starting in 2026-12
        var (group, created) = instService.CreatePurchase(
            "Monitor",
            80000,
            4,
            "2026-12-01",
            paidInstallmentsCount: 1,
            firstCompetenceMonth: "2026-12");

        Assert.Equal(4, created.Count);

        // Check suggestions: safe = 2000 - 200 = 1800, usable (80%) = 1440 => closes all 3 remaining (600)
        var suggestions = instService.GetAdvanceSuggestions("2026-12", reservePercent: 20);
        Assert.Equal(180000, suggestions.SafeAvailableCents);
        Assert.Single(suggestions.Suggestions);
        Assert.True(suggestions.Suggestions[0].ClosesPurchase);
        Assert.Equal(3, suggestions.Suggestions[0].SuggestedCount);

        // Advance 2 latest installments with R$ 20,00 discount
        var result = instService.AdvanceInstallments(
            group.Id,
            targetMonth: "2026-12",
            strategy: "last",
            count: 2,
            markAsPaid: true,
            discountCents: 2000);

        Assert.Equal(2, result.AdvancedTransactions.Count);
        Assert.Equal(40000, result.TotalOriginalCents);
        Assert.Equal(2000, result.TotalDiscountCents);
        Assert.Equal(38000, result.TotalFinalCents);
        Assert.All(result.AdvancedTransactions, tx =>
        {
            Assert.Equal("2026-12", tx.CompetenceMonth);
            Assert.Equal("paid", tx.Status);
            Assert.Contains("Adiantada", tx.Notes ?? "");
        });

        // Overview 2026-12 realized expense should be 200 (1st) + 380 (2 advanced with discount) = 580
        var overview = overviewService.GetMonthlyOverview("2026-12");
        Assert.Equal(58000, overview.Summary.RealizedExpenseCents);

        // Remaining balance on group should be just 1 pending installment (2027-01)
        var detail = instService.GetGroupDetail(group.Id, "2026-12");
        Assert.Equal(3, detail.Summary.PaidCount);
        Assert.Equal(1, detail.Summary.PendingCount);
        Assert.Equal(20000, detail.Summary.RemainingAmountCents);
        Assert.Equal("2027-01", detail.Summary.NextPendingMonth);
    }
}
