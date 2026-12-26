using Financeiro.Domain;
using Xunit;

namespace Financeiro.Tests.Domain;

public sealed class MoneyAndDatesTests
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
}
