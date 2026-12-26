using System.Text.RegularExpressions;

namespace Financeiro.Domain;

public sealed record MessageParseContext(
    string TodayDateKey,
    IReadOnlyList<CategoryRecord> Categories,
    IReadOnlyList<AccountRecord> Accounts,
    IReadOnlyList<CreditCardRecord> CreditCards);

public sealed record ParsedQuickMessage(
    string Description,
    string Type,
    long AmountCents,
    string TransactionDate,
    string Status,
    int InstallmentCount,
    string? RecurrenceFrequency,
    long? CategoryId,
    long? AccountId,
    long? CreditCardId);

public static partial class MessageParser
{
    private static readonly string[] IncomeKeywords =
    [
        "recebi", "salario", "entrada", "freela", "freelance", "reembolso",
        "rendimento", "dividendo", "pix recebido", "deposito", "bonus", "13o", "ferias"
    ];

    private static readonly string[] PendingKeywords =
        ["pendente", "previsto", "prevista", "a pagar", "agendado", "agendada"];

    private static readonly string[] PaidKeywords = ["pago", "paga", "quitado", "quitada"];

    private static readonly (string[] CategoryNames, string[] Keywords)[] CategoryKeywords =
    [
        (["salario"], ["salario", "holerite", "pagamento mensal", "adiantamento"]),
        (["renda extra"], ["freela", "freelance", "reembolso", "dividendo", "rendimento", "comissao", "extra"]),
        (["alimentacao"], ["almoco", "jantar", "janta", "cafe", "padaria", "mercado", "supermercado", "ifood", "lanche", "restaurante", "pizza", "hamburguer", "acougue", "hortifruti", "feira", "bebida", "carne", "pastel"]),
        (["transporte"], ["uber", "99", "99pop", "taxi", "gasolina", "etanol", "combustivel", "posto", "onibus", "metro", "passagem", "estacionamento", "pedagio", "oficina", "mecanico", "ipva"]),
        (["saude"], ["farmacia", "remedio", "medicamento", "medico", "consulta", "dentista", "exame", "hospital", "academia", "plano de saude", "terapia", "psicologo"]),
        (["assinaturas"], ["netflix", "spotify", "prime", "amazon prime", "disney", "hbo", "max", "youtube", "icloud", "chatgpt", "assinatura", "mensalidade"]),
        (["moradia"], ["aluguel", "condominio", "iptu", "luz", "energia", "agua", "gas", "internet", "wifi", "faxina", "casa"]),
        (["lazer"], ["cinema", "show", "bar", "cerveja", "festa", "viagem", "hotel", "ingresso", "jogo", "game"]),
        (["compras"], ["compra", "roupa", "tenis", "sapato", "notebook", "celular", "iphone", "monitor", "amazon", "mercado livre", "shopee", "magazine", "presente", "movel"])
    ];

    [GeneratedRegex(@"(?:^|\s)(\d{1,2})/(\d{1,2})/(\d{4})(?=\s|$)")]
    private static partial Regex FullDateRegex();

    [GeneratedRegex(@"(?:^|\s)(\d{1,2})/(\d{1,2})(?=\s|$)")]
    private static partial Regex ShortDateRegex();

    [GeneratedRegex(@"(?:^|\s)(\d{1,3})x(?=\s|$)", RegexOptions.IgnoreCase)]
    private static partial Regex InstallmentRegex();

    [GeneratedRegex(@"(?:R\$\s*)?([+-])?\s*(\d{1,3}(?:\.\d{3})+,\d{1,2}|\d+[,.]\d{1,2}|\d+)(?![a-zA-Z0-9])", RegexOptions.IgnoreCase)]
    private static partial Regex AmountRegex();

    public static ParsedQuickMessage Parse(string rawText, MessageParseContext context)
    {
        var trimmed = rawText.Trim();
        if (string.IsNullOrEmpty(trimmed))
            throw new ValidationError("Envie uma mensagem com descrição e valor. Ex.: \"almoço 35,90\".");

        Dates.AssertDateKey(context.TodayDateKey, "todayDateKey");
        var originalNormalized = Normalize(trimmed);

        var (txDate, afterDate) = ExtractDate(trimmed, context.TodayDateKey);
        var (recFreq, afterRec) = ExtractRecurrence(afterDate);
        var (installmentCount, afterInst) = ExtractInstallments(afterRec);
        var (explicitStatus, afterStatus) = ExtractStatus(afterInst);
        var (amountCents, hasExplicitPlus, afterAmount) = ExtractAmount(afterStatus);

        var type = hasExplicitPlus || IncomeKeywords.Any(k => ContainsWholeTerm(originalNormalized, k))
            ? "income"
            : "expense";

        var activeCards = context.CreditCards.Where(c => !c.IsArchived).OrderByDescending(c => c.Name.Length).ToList();
        var activeAccounts = context.Accounts.Where(a => !a.IsArchived).OrderByDescending(a => a.Name.Length).ToList();

        var (card, afterCard) = FindEntityMatch(afterAmount, activeCards, c => c.Name);
        AccountRecord? account = null;
        var afterAccount = afterCard;
        if (card is null)
            (account, afterAccount) = FindEntityMatch(afterCard, activeAccounts, a => a.Name);

        var descSource = Regex.Replace(afterAccount, @"\b(?:recebi|paguei|gastei|comprei)\b", "", RegexOptions.IgnoreCase);
        var description = CleanDescription(descSource, type == "income" ? "Entrada via Telegram" : "Gasto via Telegram");
        var categoryId = DetectCategoryId(originalNormalized, type, context.Categories);
        var status = explicitStatus ?? (type == "expense" ? "pending" : "paid");

        return new ParsedQuickMessage(
            description,
            type,
            amountCents,
            txDate,
            status,
            installmentCount,
            installmentCount > 1 ? null : recFreq,
            categoryId,
            account?.Id,
            card?.Id);
    }

    private static string Normalize(string value) =>
        Regex.Replace(GenericBrazilianCsvParser.NormalizeText(value), @"\s+", " ");

    private static bool ContainsWholeTerm(string normalizedText, string normalizedTerm)
    {
        if (string.IsNullOrEmpty(normalizedTerm)) return false;
        var pattern = $@"(?:^|[^a-z0-9]){Regex.Escape(normalizedTerm)}(?:$|[^a-z0-9])";
        return Regex.IsMatch(normalizedText, pattern, RegexOptions.IgnoreCase);
    }

    private static string RemoveFirstMatch(string text, string match)
    {
        var idx = text.IndexOf(match, StringComparison.Ordinal);
        return idx == -1 ? text : $"{text[..idx]} {text[(idx + match.Length)..]}";
    }

    private static string RemoveNormalizedTerm(string text, string normalizedTerm)
    {
        var words = text.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var termWords = normalizedTerm.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (termWords.Length == 0) return text;

        for (var i = 0; i <= words.Length - termWords.Length; i++)
        {
            var slice = string.Join(' ', words.Skip(i).Take(termWords.Length));
            var cleaned = Regex.Replace(slice, @"^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$", "");
            if (Normalize(cleaned) == normalizedTerm)
                return string.Join(' ', words.Take(i).Concat(words.Skip(i + termWords.Length)));
        }
        return text;
    }

    private static (string, string) ExtractDate(string text, string todayDateKey)
    {
        var normalized = Normalize(text);
        if (ContainsWholeTerm(normalized, "ontem"))
            return (Dates.ShiftDays(todayDateKey, -1), RemoveNormalizedTerm(text, "ontem"));
        if (ContainsWholeTerm(normalized, "hoje"))
            return (todayDateKey, RemoveNormalizedTerm(text, "hoje"));

        var full = FullDateRegex().Match(text);
        if (full.Success)
        {
            var candidate = $"{full.Groups[3].Value}-{full.Groups[2].Value.PadLeft(2, '0')}-{full.Groups[1].Value.PadLeft(2, '0')}";
            if (Dates.IsValidDateKey(candidate))
                return (candidate, RemoveFirstMatch(text, full.Value.Trim()));
        }

        var shortM = ShortDateRegex().Match(text);
        if (shortM.Success)
        {
            var candidate = $"{todayDateKey[..4]}-{shortM.Groups[2].Value.PadLeft(2, '0')}-{shortM.Groups[1].Value.PadLeft(2, '0')}";
            if (Dates.IsValidDateKey(candidate))
                return (candidate, RemoveFirstMatch(text, shortM.Value.Trim()));
        }

        return (todayDateKey, text);
    }

    private static (string?, string) ExtractRecurrence(string text)
    {
        var cleanedYearly = Regex.Replace(text, @"#anual\b", "", RegexOptions.IgnoreCase);
        if (cleanedYearly != text) return ("yearly", cleanedYearly);

        var cleanedMonthly = Regex.Replace(text, @"#(?:recorrente|mensal|fixo|fixa)\b", "", RegexOptions.IgnoreCase);
        if (cleanedMonthly != text) return ("monthly", cleanedMonthly);

        var normalized = Normalize(text);
        foreach (var term in new[] { "todo ano", "anual", "anualmente" })
        {
            if (ContainsWholeTerm(normalized, term))
                return ("yearly", RemoveNormalizedTerm(text, term));
        }
        foreach (var term in new[] { "todo mes", "mensal", "mensalmente", "recorrente", "fixo", "fixa" })
        {
            if (ContainsWholeTerm(normalized, term))
                return ("monthly", RemoveNormalizedTerm(text, term));
        }

        return (null, text);
    }

    private static (int, string) ExtractInstallments(string text)
    {
        var match = InstallmentRegex().Match(text);
        if (!match.Success) return (1, text);
        var count = int.Parse(match.Groups[1].Value);
        if (count < 1 || count > 120)
            throw new ValidationError("O número de parcelas deve estar entre 1 e 120.");
        return (count, RemoveFirstMatch(text, match.Value.Trim()));
    }

    private static (string?, string) ExtractStatus(string text)
    {
        var pendingTag = Regex.Replace(text, @"#(?:pendente|previsto)\b", "", RegexOptions.IgnoreCase);
        if (pendingTag != text) return ("pending", pendingTag);

        var paidTag = Regex.Replace(text, @"#(?:pago|paga)\b", "", RegexOptions.IgnoreCase);
        if (paidTag != text) return ("paid", paidTag);

        var normalized = Normalize(text);
        foreach (var kw in PendingKeywords)
            if (ContainsWholeTerm(normalized, kw))
                return ("pending", RemoveNormalizedTerm(text, kw));

        foreach (var kw in PaidKeywords)
            if (ContainsWholeTerm(normalized, kw))
                return ("paid", RemoveNormalizedTerm(text, kw));

        return (null, text);
    }

    private static (long, bool, string) ExtractAmount(string text)
    {
        var candidates = new List<(string Full, string Sign, string Numeric)>();
        foreach (Match m in AmountRegex().Matches(text))
        {
            var prev = m.Index > 0 ? text[m.Index - 1] : '\0';
            var next = m.Index + m.Length < text.Length ? text[m.Index + m.Length] : '\0';
            if (prev == '/' || next == '/') continue;
            candidates.Add((m.Value, m.Groups[1].Value, m.Groups[2].Value));
        }

        if (candidates.Count == 0)
            throw new ValidationError("Não encontrei um valor na mensagem. Exemplo: \"almoço 35,90\" ou \"uber 24,50 nubank\".");

        var preferred =
            candidates.FirstOrDefault(candidate => candidate.Full.Contains("R$", StringComparison.OrdinalIgnoreCase)) is var currencyMatch && currencyMatch.Full is not null
                ? currencyMatch
                : candidates.LastOrDefault(candidate => candidate.Numeric.Contains(',') || candidate.Numeric.Contains('.')) is var decimalMatch && decimalMatch.Full is not null
                    ? decimalMatch
                    : candidates[^1];

        var cents = Math.Abs(Money.ParseMoneyToCents(preferred.Numeric));
        if (cents <= 0)
            throw new ValidationError("O valor informado deve ser maior que zero.");

        return (cents, preferred.Sign == "+", RemoveFirstMatch(text, preferred.Full));
    }

    private static (T?, string) FindEntityMatch<T>(string text, List<T> entities, Func<T, string> nameSelector) where T : class
    {
        var normalized = Normalize(text);
        foreach (var entity in entities)
        {
            var normName = Normalize(nameSelector(entity));
            if (!string.IsNullOrEmpty(normName) && ContainsWholeTerm(normalized, normName))
                return (entity, RemoveNormalizedTerm(text, normName));
        }
        return (null, text);
    }

    private static long? DetectCategoryId(string normalizedText, string type, IReadOnlyList<CategoryRecord> categories)
    {
        var compatible = categories
            .Where(category => category.Type == "both" || category.Type == type)
            .OrderByDescending(category => category.Name.Length)
            .ToList();

        foreach (var cat in compatible)
        {
            var normName = Normalize(cat.Name);
            if (!string.IsNullOrEmpty(normName) && normName != "outros" && ContainsWholeTerm(normalizedText, normName))
                return cat.Id;
        }

        foreach (var (names, keywords) in CategoryKeywords)
        {
            if (!keywords.Any(keyword => ContainsWholeTerm(normalizedText, keyword))) continue;
            var matchedCategory = compatible.FirstOrDefault(category => names.Contains(Normalize(category.Name)));
            if (matchedCategory is not null) return matchedCategory.Id;
        }

        return null;
    }

    private static string CleanDescription(string raw, string fallback)
    {
        var cleaned = Regex.Replace(raw, @"\b(?:no|na|do|da|em|cartao|cartão|conta|pelo|pela)\s*$", "", RegexOptions.IgnoreCase);
        cleaned = Regex.Replace(cleaned, @"^\s*(?:no|na|do|da|em|cartao|cartão|conta|pelo|pela)\b", "", RegexOptions.IgnoreCase);
        cleaned = Regex.Replace(cleaned, @"\s+(?:no|na|cartao|cartão|conta)\s+", " ", RegexOptions.IgnoreCase);
        cleaned = Regex.Replace(cleaned, @"\s{2,}", " ").Trim(' ', '-', '–', '—', ',', '.', ':', ';');
        var finalText = string.IsNullOrEmpty(cleaned) ? fallback : cleaned;
        return char.ToUpper(finalText[0]) + finalText[1..];
    }
}
