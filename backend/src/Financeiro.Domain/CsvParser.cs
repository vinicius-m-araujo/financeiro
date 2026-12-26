using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Financeiro.Domain;

public sealed record CsvColumnMapping(
    string DateColumn,
    string DescriptionColumn,
    string AmountColumn,
    bool InvertSign = false);

public sealed record ParsedCsvRow(
    int LineNumber,
    string TransactionDate,
    string Description,
    string Type,
    long AmountCents);

public sealed record CsvRowError(int LineNumber, string Message);

public sealed record CsvParseResult(
    List<string> Headers,
    List<ParsedCsvRow> Rows,
    List<CsvRowError> Errors);

public interface ICsvStatementParser
{
    string Id { get; }
    string Label { get; }
    CsvParseResult Parse(string csvText, CsvColumnMapping? mapping = null);
}

public sealed partial class GenericBrazilianCsvParser : ICsvStatementParser
{
    public string Id => "generic-br";
    public string Label => "CSV Genérico (BR / Bancos)";

    [GeneratedRegex(@"^(\d{2})/(\d{2})/(\d{4})$")]
    private static partial Regex BrDateRegex();

    public CsvParseResult Parse(string csvText, CsvColumnMapping? mapping = null)
    {
        var clean = csvText.TrimStart('\uFEFF').Trim();
        if (string.IsNullOrEmpty(clean))
            throw new ValidationError("O arquivo CSV está vazio.");

        var lines = Regex.Split(clean, @"\r?\n")
            .Where(line => !string.IsNullOrWhiteSpace(line))
            .ToList();
        if (lines.Count < 2)
            throw new ValidationError("O CSV precisa conter cabeçalho e ao menos uma linha de dados.");

        var delimiter = DetectDelimiter(lines[0]);
        var headers = SplitCsvLine(lines[0], delimiter);

        var dateIdx = FindColumnIndex(headers, mapping?.DateColumn, ["data", "date", "dt"]);
        var descIdx = FindColumnIndex(headers, mapping?.DescriptionColumn, [
            "descricao", "historico", "titulo", "title", "estabelecimento", "description", "memo"
        ]);
        var amountIdx = FindColumnIndex(headers, mapping?.AmountColumn, [
            "valor", "amount", "quantia", "value"
        ]);

        if (dateIdx == -1 || descIdx == -1 || amountIdx == -1)
            throw new ValidationError(
                "Não foi possível identificar automaticamente as colunas de Data, Descrição e Valor. Informe o mapeamento manual.");

        var rows = new List<ParsedCsvRow>();
        var errors = new List<CsvRowError>();

        for (var i = 1; i < lines.Count; i++)
        {
            var lineNumber = i + 1;
            var cells = SplitCsvLine(lines[i], delimiter);
            try
            {
                var dateRaw = dateIdx < cells.Count ? cells[dateIdx] : "";
                var descRaw = descIdx < cells.Count ? cells[descIdx].Trim() : "";
                var amountRaw = amountIdx < cells.Count ? cells[amountIdx] : "";

                var txDate = ParseFlexibleDate(dateRaw);
                if (string.IsNullOrEmpty(descRaw))
                    throw new ValidationError("Descrição vazia.");

                var signedCents = Money.ParseMoneyToCents(amountRaw);
                if (mapping?.InvertSign == true) signedCents = -signedCents;
                if (signedCents == 0)
                    throw new ValidationError("Valor igual a zero.");

                rows.Add(new ParsedCsvRow(
                    lineNumber,
                    txDate,
                    descRaw,
                    signedCents > 0 ? "income" : "expense",
                    Math.Abs(signedCents)));
            }
            catch (Exception ex)
            {
                errors.Add(new CsvRowError(lineNumber, ex.Message));
            }
        }

        return new CsvParseResult(headers, rows, errors);
    }

    private static char DetectDelimiter(string headerLine)
    {
        var semicolons = headerLine.Count(character => character == ';');
        var commas = headerLine.Count(character => character == ',');
        return semicolons >= commas ? ';' : ',';
    }

    private static List<string> SplitCsvLine(string line, char delimiter)
    {
        var cells = new List<string>();
        var current = new StringBuilder();
        var inQuotes = false;

        for (var i = 0; i < line.Length; i++)
        {
            var ch = line[i];
            if (ch == '"')
            {
                if (inQuotes && i + 1 < line.Length && line[i + 1] == '"')
                {
                    current.Append('"');
                    i++;
                }
                else
                {
                    inQuotes = !inQuotes;
                }
            }
            else if (ch == delimiter && !inQuotes)
            {
                cells.Add(current.ToString().Trim());
                current.Clear();
            }
            else
            {
                current.Append(ch);
            }
        }

        cells.Add(current.ToString().Trim());
        return cells;
    }

    internal static string NormalizeText(string value)
    {
        var normalized = value.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(normalized.Length);
        foreach (var ch in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark)
                sb.Append(ch);
        }
        return sb.ToString().ToLowerInvariant().Trim();
    }

    private static int FindColumnIndex(List<string> headers, string? explicitName, string[] candidates)
    {
        var normalized = headers.Select(NormalizeText).ToList();
        if (!string.IsNullOrWhiteSpace(explicitName))
        {
            var target = NormalizeText(explicitName);
            var idx = normalized.IndexOf(target);
            if (idx != -1) return idx;
            throw new ValidationError($"Coluna \"{explicitName}\" não encontrada no cabeçalho do CSV.");
        }

        foreach (var candidate in candidates)
        {
            var matchIndex = normalized.FindIndex(header => header == candidate || header.Contains(candidate));
            if (matchIndex != -1) return matchIndex;
        }
        return -1;
    }

    private static string ParseFlexibleDate(string raw)
    {
        var value = raw.Trim();
        if (Dates.IsValidDateKey(value)) return value;

        var dateMatch = BrDateRegex().Match(value);
        if (dateMatch.Success)
        {
            var iso = $"{dateMatch.Groups[3].Value}-{dateMatch.Groups[2].Value}-{dateMatch.Groups[1].Value}";
            if (Dates.IsValidDateKey(iso)) return iso;
        }

        throw new ValidationError($"Data inválida no CSV: \"{raw}\". Use YYYY-MM-DD ou DD/MM/YYYY.");
    }
}

public static class CsvSerializer
{
    public static string SerializeTransactions(
        IReadOnlyList<TransactionRecord> items,
        IReadOnlyList<CategoryRecord> categories)
    {
        var categoryNamesById = categories.ToDictionary(category => category.Id, category => category.Name);
        var lines = new List<string> { "Data;Competencia;Descricao;Tipo;Status;Valor;Categoria" };

        foreach (var item in items)
        {
            var typeLabel = item.Type == "income" ? "Entrada" : "Saida";
            var statusLabel = item.Status == "paid" ? "Pago" : "Pendente";
            var amountStr = (item.AmountCents / 100.0).ToString("0.00", CultureInfo.InvariantCulture).Replace('.', ',');
            var catName = item.CategoryId.HasValue && categoryNamesById.TryGetValue(item.CategoryId.Value, out var categoryName) ? categoryName : "";
            var safeDesc = $"\"{item.Description.Replace("\"", "\"\"")}\"";
            lines.Add(string.Join(';', item.TransactionDate, item.CompetenceMonth, safeDesc, typeLabel, statusLabel, amountStr, catName));
        }

        return "\uFEFF" + string.Join('\n', lines) + "\n";
    }

    public static string GenerateTemplate()
    {
        var lines = new[]
        {
            "Data;Descricao;Valor",
            "05/12/2026;Salario mensal;5.000,00",
            "07/12/2026;Supermercado;-320,50",
            "10/12/2026;Internet fibra;-119,90",
            "15/12/2026;Restaurante;-85,00"
        };
        return "\uFEFF" + string.Join('\n', lines) + "\n";
    }
}
