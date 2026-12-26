using Financeiro.Application;
using Financeiro.Domain;
using Xunit;

namespace Financeiro.Tests.Application;

public sealed class TelegramMessageFormatterTests
{
    [Fact]
    public void BuildHealthSummaryText_ReportsAlertWhenProjectedBalanceIsNegative()
    {
        var summary = new MonthlySummary(100000, 100000, 50000, 150000, 50000, -50000);
        var text = TelegramMessageFormatter.BuildHealthSummaryText("2026-12", summary);

        Assert.Contains("Saúde financeira (2026-12)", text);
        Assert.Contains("Alerta", text);
    }

    [Fact]
    public void BuildCategoryKeyboard_FiltersIncompatibleCategories()
    {
        var tx = new TransactionRecord(
            1, "Almoço", "expense", 3500, "2026-12-25", "2026-12", "pending",
            null, null, null, null, null, null, null, "telegram", null, "");
        var categories = new List<CategoryRecord>
        {
            new(1, "Salário", "income", "#10b981", true, ""),
            new(2, "Alimentação", "expense", "#f59e0b", true, ""),
            new(3, "Outros", "both", "#64748b", true, "")
        };

        var keyboard = TelegramMessageFormatter.BuildCategoryKeyboard(tx, categories);
        var labels = keyboard.InlineKeyboard.SelectMany(r => r).Select(b => b.Text).ToList();

        Assert.DoesNotContain("Salário", labels);
        Assert.Contains("Alimentação", labels);
        Assert.Contains("Outros", labels);
    }
}
