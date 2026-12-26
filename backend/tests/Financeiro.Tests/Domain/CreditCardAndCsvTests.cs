using Financeiro.Domain;
using Xunit;

namespace Financeiro.Tests.Domain;

public sealed class CreditCardAndCsvTests
{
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
}
