using System.Text.RegularExpressions;

namespace Financeiro.Domain;

public static partial class Money
{
    [GeneratedRegex(@"^\d+(\.\d{1,2})?$")]
    private static partial Regex NormalizedAmountRegex();

    public static long AssertPositiveCents(long amountCents, string fieldName = "valor")
    {
        if (amountCents <= 0)
            throw new ValidationError($"O campo \"{fieldName}\" deve ser um inteiro positivo em centavos.");
        return amountCents;
    }

    public static List<long> SplitInstallmentsCents(long totalAmountCents, int installmentCount)
    {
        AssertPositiveCents(totalAmountCents, "totalAmountCents");
        if (installmentCount < 1 || installmentCount > 120)
            throw new ValidationError("O número de parcelas deve estar entre 1 e 120.");

        var baseAmount = totalAmountCents / installmentCount;
        var remainder = totalAmountCents % installmentCount;
        return Enumerable.Range(0, installmentCount)
            .Select(index => index == 0 ? baseAmount + remainder : baseAmount)
            .ToList();
    }

    public static long ParseMoneyToCents(string raw)
    {
        var cleaned = raw.Trim()
            .Replace("R$", "", StringComparison.OrdinalIgnoreCase);
        cleaned = Regex.Replace(cleaned, @"\s+", "");
        if (string.IsNullOrEmpty(cleaned))
            throw new ValidationError("Valor monetário vazio.");

        var negative = cleaned.StartsWith('-');
        var unsigned = cleaned.TrimStart('+', '-');

        string normalized;
        if (unsigned.Contains(',') && unsigned.Contains('.'))
        {
            var lastComma = unsigned.LastIndexOf(',');
            var lastDot = unsigned.LastIndexOf('.');
            normalized = lastComma > lastDot
                ? unsigned.Replace(".", "").Replace(',', '.')
                : unsigned.Replace(",", "");
        }
        else if (unsigned.Contains(','))
        {
            normalized = unsigned.Replace(',', '.');
        }
        else
        {
            normalized = unsigned;
        }

        if (!NormalizedAmountRegex().IsMatch(normalized))
            throw new ValidationError($"Formato monetário inválido: \"{raw}\".");

        var parts = normalized.Split('.');
        var whole = long.Parse(parts[0]);
        var fracStr = parts.Length > 1 ? parts[1].PadRight(2, '0') : "00";
        var cents = whole * 100 + long.Parse(fracStr);
        return negative ? -cents : cents;
    }

    public static string FormatCentsBrl(long cents)
    {
        var negative = cents < 0;
        var abs = Math.Abs(cents);
        var reais = abs / 100;
        var frac = abs % 100;
        var reaisFormatted = Regex.Replace(reais.ToString(), @"\B(?=(\d{3})+(?!\d))", ".");
        return $"{(negative ? "-" : "")}R$ {reaisFormatted},{frac:D2}";
    }
}
