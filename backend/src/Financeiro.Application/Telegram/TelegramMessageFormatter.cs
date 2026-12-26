using Financeiro.Domain;

namespace Financeiro.Application;

public static class TelegramMessageFormatter
{
    public static string FormatDateBr(string dateKey) =>
        $"{dateKey.Substring(8, 2)}/{dateKey.Substring(5, 2)}/{dateKey[..4]}";

    public static string BuildHelpText() => string.Join('\n',
        "💸 Controle Financeiro — Bot Local",
        "",
        "Envie uma mensagem curta para registrar um lançamento:",
        "• almoço 35,90",
        "• uber 24,50 nubank",
        "• notebook 3000 10x inter",
        "• netflix 55,90 mensal nubank",
        "• seguro 1200 anual",
        "• recebi salário 5000",
        "• mercado ontem 182,40",
        "• aluguel 1500 pendente",
        "• farmácia 48,90 12/12",
        "",
        "Comandos:",
        "/resumo — entradas, saídas e sobra do mês atual",
        "/desfazer — remove o último lançamento enviado",
        "/ajuda — exibe esta mensagem");

    public static string BuildSummaryText(string month, MonthlySummary summary) => string.Join('\n',
        $"📊 Resumo de {month}",
        "",
        "Realizado (pago/recebido):",
        $"• Entradas: {Money.FormatCentsBrl(summary.RealizedIncomeCents)}",
        $"• Saídas: {Money.FormatCentsBrl(summary.RealizedExpenseCents)}",
        $"• Sobra: {Money.FormatCentsBrl(summary.RealizedBalanceCents)}",
        "",
        "Projetado (inclui pendentes):",
        $"• Entradas: {Money.FormatCentsBrl(summary.ProjectedIncomeCents)}",
        $"• Saídas: {Money.FormatCentsBrl(summary.ProjectedExpenseCents)}",
        $"• Sobra: {Money.FormatCentsBrl(summary.ProjectedBalanceCents)}");

    public static string BuildHealthSummaryText(string month, MonthlySummary summary)
    {
        var healthMessage = summary.ProjectedBalanceCents < 0
            ? "🔴 Alerta: projeção do mês está no negativo."
            : summary.ProjectedIncomeCents > 0 && (double)summary.ProjectedBalanceCents / summary.ProjectedIncomeCents >= 0.2
                ? "🟢 Saudável: boa folga projetada no mês."
                : "🟡 Atenção: margem apertada no mês.";

        return string.Join('\n',
            $"🩺 Saúde financeira ({month})",
            healthMessage,
            $"• Sobra realizada: {Money.FormatCentsBrl(summary.RealizedBalanceCents)}",
            $"• Sobra projetada: {Money.FormatCentsBrl(summary.ProjectedBalanceCents)}",
            $"• Saídas projetadas: {Money.FormatCentsBrl(summary.ProjectedExpenseCents)}",
            "",
            "Se precisar remover, use /desfazer.");
    }

    public static string BuildTransactionMessage(
        TransactionRecord transaction,
        IReadOnlyList<CategoryRecord> categories,
        string? creditCardName,
        string? accountName,
        string step)
    {
        var categoryName = categories.FirstOrDefault(category => category.Id == transaction.CategoryId)?.Name ?? "Sem categoria";
        var transactionLabel = transaction.Type == "income" ? "Entrada lançada" : "Despesa lançada";
        var statusLabel = transaction.Status == "paid" ? "Pago" : "Pendente";

        string? prompt = step switch
        {
            "status" => transaction.Type == "expense" ? "Foi pago ou não?" : "Já foi recebido?",
            "month" => "Em qual fatura entra (esse mês ou mês que vem)?",
            "category" => "Agora escolha a categoria:",
            _ => null
        };

        var lines = new List<string?>
        {
            $"✅ {transactionLabel}",
            $"• Descrição: {transaction.Description}",
            $"• Valor: {Money.FormatCentsBrl(transaction.AmountCents)}",
            $"• Categoria: {categoryName}",
            creditCardName is not null ? $"• Cartão: {creditCardName}" : accountName is not null ? $"• Conta: {accountName}" : null,
            $"• Data: {FormatDateBr(transaction.TransactionDate)} (comp. {transaction.CompetenceMonth})",
            $"• Status: {statusLabel}"
        };

        if (prompt is not null)
        {
            lines.Add("");
            lines.Add(prompt);
        }
        return string.Join('\n', lines.Where(line => line is not null));
    }

    public static TelegramInlineKeyboard BuildStatusKeyboard(TransactionRecord transaction) => new([
        [
            new TelegramInlineButton("✅ Pago", $"status:tx:{transaction.Id}:paid"),
            new TelegramInlineButton("⏳ Pendente", $"status:tx:{transaction.Id}:pending")
        ],
        [new TelegramInlineButton("↩️ Desfazer", $"undo:tx:{transaction.Id}")]
    ]);

    public static TelegramInlineKeyboard BuildMonthKeyboard(TransactionRecord transaction)
    {
        var currentMonth = Dates.MonthKeyFromDate(transaction.TransactionDate);
        var nextMonth = Dates.AddMonths(currentMonth, 1);
        return new([
            [
                new TelegramInlineButton($"{(transaction.CompetenceMonth == currentMonth ? "✓ " : "")}📅 Esse mês ({currentMonth})", $"month:tx:{transaction.Id}:{currentMonth}"),
                new TelegramInlineButton($"{(transaction.CompetenceMonth == nextMonth ? "✓ " : "")}➡️ Mês que vem ({nextMonth})", $"month:tx:{transaction.Id}:{nextMonth}")
            ],
            [new TelegramInlineButton("↩️ Desfazer", $"undo:tx:{transaction.Id}")]
        ]);
    }

    public static TelegramInlineKeyboard BuildCategoryKeyboard(TransactionRecord transaction, IReadOnlyList<CategoryRecord> categories)
    {
        var compatibleCategories = categories.Where(category => category.Type == "both" || category.Type == transaction.Type).ToList();
        var keyboardRows = new List<List<TelegramInlineButton>>();
        for (var index = 0; index < compatibleCategories.Count; index += 2)
        {
            var rowButtons = compatibleCategories
                .Skip(index)
                .Take(2)
                .Select(category => new TelegramInlineButton(
                    $"{(transaction.CategoryId == category.Id ? "✓ " : "")}{category.Name}",
                    $"cat:tx:{transaction.Id}:{category.Id}"))
                .ToList();
            keyboardRows.Add(rowButtons);
        }
        keyboardRows.Add([new TelegramInlineButton("↩️ Desfazer", $"undo:tx:{transaction.Id}")]);
        return new(keyboardRows);
    }

    public static TelegramInlineKeyboard BuildUndoKeyboard(string kind, long id) =>
        new([[new TelegramInlineButton("↩️ Desfazer", $"undo:{kind}:{id}")]]);
}
