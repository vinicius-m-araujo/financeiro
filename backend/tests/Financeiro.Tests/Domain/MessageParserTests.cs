using Financeiro.Domain;
using Xunit;

namespace Financeiro.Tests.Domain;

public sealed class MessageParserTests
{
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
