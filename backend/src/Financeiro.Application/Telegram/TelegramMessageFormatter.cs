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
        var health = summary.ProjectedBalanceCents < 0
            ? "🔴 Alerta: projeção do mês está no negativo."
            : summary.ProjectedIncomeCents > 0 && (double)summary.ProjectedBalanceCents / summary.ProjectedIncomeCents >= 0.2
                ? "🟢 Saudável: boa folga projetada no mês."
                : "🟡 Atenção: margem apertada no mês.";

        return string.Join('\n',
            $"🩺 Saúde financeira ({month})",
            health,
            $"• Sobra realizada: {Money.FormatCentsBrl(summary.RealizedBalanceCents)}",
            $"• Sobra projetada: {Money.FormatCentsBrl(summary.ProjectedBalanceCents)}",
            $"• Saídas projetadas: {Money.FormatCentsBrl(summary.ProjectedExpenseCents)}",
            "",
            "Se precisar remover, use /desfazer.");
    }

    public static string BuildTransactionMessage(
        TransactionRecord tx,
        IReadOnlyList<CategoryRecord> categories,
        string? cardName,
        string? accountName,
        string step)
    {
        var catName = categories.FirstOrDefault(c => c.Id == tx.CategoryId)?.Name ?? "Sem categoria";
        var label = tx.Type == "income" ? "Entrada lançada" : "Despesa lançada";
        var statusLabel = tx.Status == "paid" ? "Pago" : "Pendente";

        string? prompt = step switch
        {
            "status" => tx.Type == "expense" ? "Foi pago ou não?" : "Já foi recebido?",
            "month" => "Em qual fatura entra (esse mês ou mês que vem)?",
            "category" => "Agora escolha a categoria:",
            _ => null
        };

        var lines = new List<string?>
        {
            $"✅ {label}",
            $"• Descrição: {tx.Description}",
            $"• Valor: {Money.FormatCentsBrl(tx.AmountCents)}",
            $"• Categoria: {catName}",
            cardName is not null ? $"• Cartão: {cardName}" : accountName is not null ? $"• Conta: {accountName}" : null,
            $"• Data: {FormatDateBr(tx.TransactionDate)} (comp. {tx.CompetenceMonth})",
            $"• Status: {statusLabel}"
        };

        if (prompt is not null)
        {
            lines.Add("");
            lines.Add(prompt);
        }
        return string.Join('\n', lines.Where(l => l is not null));
    }

    public static TelegramInlineKeyboard BuildStatusKeyboard(TransactionRecord tx) => new([
        [
            new TelegramInlineButton("✅ Pago", $"status:tx:{tx.Id}:paid"),
            new TelegramInlineButton("⏳ Pendente", $"status:tx:{tx.Id}:pending")
        ],
        [new TelegramInlineButton("↩️ Desfazer", $"undo:tx:{tx.Id}")]
    ]);

    public static TelegramInlineKeyboard BuildMonthKeyboard(TransactionRecord tx)
    {
        var thisMonth = Dates.MonthKeyFromDate(tx.TransactionDate);
        var nextMonth = Dates.AddMonths(thisMonth, 1);
        return new([
            [
                new TelegramInlineButton($"{(tx.CompetenceMonth == thisMonth ? "✓ " : "")}📅 Esse mês ({thisMonth})", $"month:tx:{tx.Id}:{thisMonth}"),
                new TelegramInlineButton($"{(tx.CompetenceMonth == nextMonth ? "✓ " : "")}➡️ Mês que vem ({nextMonth})", $"month:tx:{tx.Id}:{nextMonth}")
            ],
            [new TelegramInlineButton("↩️ Desfazer", $"undo:tx:{tx.Id}")]
        ]);
    }

    public static TelegramInlineKeyboard BuildCategoryKeyboard(TransactionRecord tx, IReadOnlyList<CategoryRecord> categories)
    {
        var compatible = categories.Where(c => c.Type == "both" || c.Type == tx.Type).ToList();
        var rows = new List<List<TelegramInlineButton>>();
        for (var i = 0; i < compatible.Count; i += 2)
        {
            rows.Add(compatible.Skip(i).Take(2)
                .Select(c => new TelegramInlineButton($"{(tx.CategoryId == c.Id ? "✓ " : "")}{c.Name}", $"cat:tx:{tx.Id}:{c.Id}"))
                .ToList());
        }
        rows.Add([new TelegramInlineButton("↩️ Desfazer", $"undo:tx:{tx.Id}")]);
        return new(rows);
    }

    public static TelegramInlineKeyboard BuildUndoKeyboard(string kind, long id) =>
        new([[new TelegramInlineButton("↩️ Desfazer", $"undo:{kind}:{id}")]]);
}
