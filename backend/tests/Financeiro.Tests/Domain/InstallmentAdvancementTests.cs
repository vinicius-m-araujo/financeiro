using Financeiro.Domain;
using Xunit;

namespace Financeiro.Tests.Domain;

public sealed class InstallmentAdvancementTests
{
    private static TransactionRecord MakeTx(long id, long groupId, int number, int count, long amountCents, string month, string status = "pending") =>
        new(id, "Notebook", "expense", amountCents, "2026-12-01", month, status, null, null, null, groupId, number, count, null, "manual", null, "2026-12-01T00:00:00Z");

    [Fact]
    public void BuildAdvancePlan_LastStrategy_SelectsLatestFutureInstallments()
    {
        var txs = new List<TransactionRecord>
        {
            MakeTx(1, 10, 1, 4, 25000, "2026-12", "paid"),
            MakeTx(2, 10, 2, 4, 25000, "2027-01"),
            MakeTx(3, 10, 3, 4, 25000, "2027-02"),
            MakeTx(4, 10, 4, 4, 25000, "2027-03"),
        };

        var plan = InstallmentAdvancementLogic.BuildAdvancePlan(txs, "2026-12", "last", count: 2);

        Assert.Equal(2, plan.Items.Count);
        Assert.Equal([3L, 4L], plan.Items.Select(i => i.TransactionId).ToList());
        Assert.Equal(50000, plan.TotalOriginalCents);
        Assert.Equal(50000, plan.TotalFinalCents);
        Assert.Equal(["2027-02", "2027-03"], plan.FreedMonths);
    }

    [Fact]
    public void BuildAdvancePlan_NextStrategy_SelectsEarliestFutureInstallments()
    {
        var txs = new List<TransactionRecord>
        {
            MakeTx(1, 10, 1, 4, 25000, "2026-12", "paid"),
            MakeTx(2, 10, 2, 4, 25000, "2027-01"),
            MakeTx(3, 10, 3, 4, 25000, "2027-02"),
            MakeTx(4, 10, 4, 4, 25000, "2027-03"),
        };

        var plan = InstallmentAdvancementLogic.BuildAdvancePlan(txs, "2026-12", "next", count: 1);

        Assert.Single(plan.Items);
        Assert.Equal(2L, plan.Items[0].TransactionId);
        Assert.Equal("2027-01", plan.Items[0].OriginalCompetenceMonth);
        Assert.Equal("2026-12", plan.Items[0].TargetCompetenceMonth);
    }

    [Fact]
    public void BuildAdvancePlan_WithDiscount_DistributesCentsDeterministically()
    {
        var txs = new List<TransactionRecord>
        {
            MakeTx(2, 10, 2, 4, 10000, "2027-01"),
            MakeTx(3, 10, 3, 4, 10000, "2027-02"),
            MakeTx(4, 10, 4, 4, 10000, "2027-03"),
        };

        var plan = InstallmentAdvancementLogic.BuildAdvancePlan(txs, "2026-12", "last", count: 3, discountCents: 1000);

        Assert.Equal(30000, plan.TotalOriginalCents);
        Assert.Equal(1000, plan.TotalDiscountCents);
        Assert.Equal(29000, plan.TotalFinalCents);
        Assert.Equal(1000, plan.Items.Sum(i => i.DiscountCents));
        Assert.Equal(29000, plan.Items.Sum(i => i.FinalAmountCents));
    }

    [Fact]
    public void BuildAdvancePlan_DiscountExceedsTotal_ThrowsValidationError()
    {
        var txs = new List<TransactionRecord>
        {
            MakeTx(2, 10, 2, 2, 10000, "2027-01"),
        };

        Assert.Throws<ValidationError>(() =>
            InstallmentAdvancementLogic.BuildAdvancePlan(txs, "2026-12", "last", count: 1, discountCents: 10000));
    }

    [Fact]
    public void BuildSuggestions_NoSafeSurplus_ReturnsEmpty()
    {
        var summary = new MonthlySummary(100000, 100000, 50000, 120000, 50000, -20000);
        var group = new InstallmentGroupRecord(10, "Notebook", 100000, 4, null, null, "2026-12-01", "2026-12", "2026-12-01T00:00:00Z");
        var txs = new List<TransactionRecord> { MakeTx(2, 10, 2, 4, 25000, "2027-01") };

        var result = InstallmentAdvancementLogic.BuildSuggestions("2026-12", summary, [group], txs);

        Assert.Equal(0, result.SafeAvailableCents);
        Assert.Empty(result.Suggestions);
    }

    [Fact]
    public void BuildSuggestions_PrioritizesClosingPurchaseWithinUsableSurplus()
    {
        // realizedIncome = 5000, projectedExpense = 3000 => safeAvailable = 2000, reserve 20% = 400, usable = 1600
        var summary = new MonthlySummary(500000, 500000, 150000, 300000, 350000, 200000);

        var longGroup = new InstallmentGroupRecord(1, "Geladeira", 300000, 6, null, null, "2026-12-01", "2026-12", "2026-12-01T00:00:00Z");
        var shortGroup = new InstallmentGroupRecord(2, "Fone", 40000, 2, null, null, "2026-12-01", "2026-12", "2026-12-01T00:00:00Z");

        var txs = new List<TransactionRecord>
        {
            MakeTx(11, 1, 2, 6, 50000, "2027-01"),
            MakeTx(12, 1, 3, 6, 50000, "2027-02"),
            MakeTx(13, 1, 4, 6, 50000, "2027-03"),
            MakeTx(14, 1, 5, 6, 50000, "2027-04"),
            MakeTx(21, 2, 1, 2, 20000, "2026-12", "paid"),
            MakeTx(22, 2, 2, 2, 20000, "2027-01"),
        };

        var result = InstallmentAdvancementLogic.BuildSuggestions("2026-12", summary, [longGroup, shortGroup], txs, reservePercent: 20);

        Assert.Equal(200000, result.SafeAvailableCents);
        Assert.Equal(40000, result.ReserveCents);
        Assert.Equal(160000, result.UsableSurplusCents);
        Assert.Equal(2, result.Suggestions.Count);

        // Short group can be completely closed, so it must come first
        Assert.Equal(2L, result.Suggestions[0].GroupId);
        Assert.True(result.Suggestions[0].ClosesPurchase);
        Assert.Equal(1, result.Suggestions[0].SuggestedCount);

        // Long group fits 3 installments (1500 <= 1600)
        Assert.Equal(1L, result.Suggestions[1].GroupId);
        Assert.False(result.Suggestions[1].ClosesPurchase);
        Assert.Equal(3, result.Suggestions[1].SuggestedCount);
    }
}
