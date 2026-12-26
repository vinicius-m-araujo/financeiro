using Financeiro.Domain;

namespace Financeiro.Application;

public sealed record ImportCsvCommitRow(
    string TransactionDate,
    string Description,
    string Type,
    long AmountCents,
    string? Status = null,
    string? CompetenceMonth = null,
    long? CategoryId = null,
    long? AccountId = null,
    long? CreditCardId = null);

public sealed class ImportExportService(
    IReadOnlyList<ICsvStatementParser> parsers,
    ITransactionRepository transactionRepository,
    ICategoryReader categoryReader,
    IAccountReader accountReader,
    ICreditCardReader creditCardReader,
    IBackupStorage backupStorage,
    BackupOptions options)
{
    private long _lastSnapshotTimestampMs;

    private ICsvStatementParser ResolveParser(string? parserId)
    {
        if (string.IsNullOrWhiteSpace(parserId)) return parsers[0];
        return parsers.FirstOrDefault(parser => parser.Id == parserId)
            ?? throw new ValidationError($"Parser CSV não encontrado: {parserId}.");
    }

    public CsvParseResult PreviewCsv(string csvText, string? parserId = null, CsvColumnMapping? columnMapping = null) =>
        ResolveParser(parserId).Parse(csvText, columnMapping);

    public List<TransactionRecord> CommitCsv(
        IReadOnlyList<ImportCsvCommitRow> rows,
        long? defaultCreditCardId = null,
        long? defaultAccountId = null,
        long? defaultCategoryId = null)
    {
        if (rows.Count == 0) throw new ValidationError("Nenhuma linha selecionada para importação.");

        var creditCardsById = creditCardReader.List().ToDictionary(card => card.Id);
        if (defaultCreditCardId.HasValue && !creditCardsById.ContainsKey(defaultCreditCardId.Value))
            throw new NotFoundError("Cartão padrão não encontrado.");
        ReferenceValidator.EnsureAccountExists(accountReader, defaultAccountId, "Conta padrão não encontrada.");
        ReferenceValidator.EnsureCategoryExists(categoryReader, defaultCategoryId, "Categoria padrão não encontrada.");

        var transactionDrafts = rows.Select(row =>
        {
            Dates.AssertDateKey(row.TransactionDate, "transactionDate");
            Money.AssertPositiveCents(row.AmountCents, "amountCents");
            var creditCardId = row.CreditCardId ?? defaultCreditCardId;
            var competenceMonth = !string.IsNullOrWhiteSpace(row.CompetenceMonth)
                ? Dates.AssertMonthKey(row.CompetenceMonth, "competenceMonth")
                : creditCardId.HasValue && creditCardsById.TryGetValue(creditCardId.Value, out var creditCard)
                    ? CreditCardLogic.CalculateInvoiceMonth(row.TransactionDate, creditCard.ClosingDay)
                    : Dates.MonthKeyFromDate(row.TransactionDate);

            return new CreateTransactionData(
                Description: row.Description.Trim(),
                Type: row.Type,
                AmountCents: row.AmountCents,
                TransactionDate: row.TransactionDate,
                CompetenceMonth: competenceMonth,
                Status: row.Status ?? "paid",
                CategoryId: row.CategoryId ?? defaultCategoryId,
                AccountId: row.AccountId ?? defaultAccountId,
                CreditCardId: creditCardId,
                Source: "csv");
        }).ToList();

        return transactionRepository.CreateMany(transactionDrafts);
    }

    public string ExportMonthCsv(string month)
    {
        Dates.AssertMonthKey(month, "month");
        var transactions = transactionRepository.ListByFilter(new TransactionFilter(month));
        var categories = categoryReader.List();
        return CsvSerializer.SerializeTransactions(transactions, categories);
    }

    public string GetCsvTemplate() => CsvSerializer.GenerateTemplate();

    public Task<BackupFileInfo> CreateBackupAsync(string prefix, CancellationToken cancellationToken = default) =>
        backupStorage.CreateBackupAsync(prefix, cancellationToken);

    public async Task<(bool Created, BackupFileInfo? Backup)> CreateSnapshotAsync(bool force = false, CancellationToken cancellationToken = default)
    {
        var currentTimestampMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        if (!force && options.SnapshotCooldownMs > 0 && currentTimestampMs - _lastSnapshotTimestampMs < options.SnapshotCooldownMs)
            return (false, null);

        var backup = await backupStorage.CreateBackupAsync("snapshot", cancellationToken);
        _lastSnapshotTimestampMs = currentTimestampMs;
        return (true, backup);
    }

    public List<BackupFileInfo> ListBackups() => backupStorage.ListBackups();

    public string ResolveBackupPath(string filename) => backupStorage.ResolveBackupPath(filename);

    public Task<byte[]> ReadBackupBytesAsync(string filename, CancellationToken cancellationToken = default) =>
        backupStorage.ReadBackupBytesAsync(filename, cancellationToken);
}
