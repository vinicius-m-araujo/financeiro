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
    ITransactionRepository txRepo,
    ICategoryReader categoryReader,
    IAccountReader accountReader,
    ICreditCardReader cardReader,
    IBackupStorage backupStorage,
    BackupOptions options)
{
    private long _lastSnapshotMs;

    private ICsvStatementParser ResolveParser(string? parserId)
    {
        if (string.IsNullOrWhiteSpace(parserId)) return parsers[0];
        return parsers.FirstOrDefault(p => p.Id == parserId)
            ?? throw new ValidationError($"Parser CSV não encontrado: {parserId}.");
    }

    public CsvParseResult PreviewCsv(string csvText, string? parserId = null, CsvColumnMapping? mapping = null) =>
        ResolveParser(parserId).Parse(csvText, mapping);

    public List<TransactionRecord> CommitCsv(
        IReadOnlyList<ImportCsvCommitRow> rows,
        long? defaultCreditCardId = null,
        long? defaultAccountId = null,
        long? defaultCategoryId = null)
    {
        if (rows.Count == 0) throw new ValidationError("Nenhuma linha selecionada para importação.");

        var cards = cardReader.List().ToDictionary(c => c.Id);
        if (defaultCreditCardId.HasValue && !cards.ContainsKey(defaultCreditCardId.Value))
            throw new NotFoundError("Cartão padrão não encontrado.");
        ReferenceValidator.EnsureAccountExists(accountReader, defaultAccountId, "Conta padrão não encontrada.");
        ReferenceValidator.EnsureCategoryExists(categoryReader, defaultCategoryId, "Categoria padrão não encontrada.");

        var drafts = rows.Select(row =>
        {
            Dates.AssertDateKey(row.TransactionDate, "transactionDate");
            Money.AssertPositiveCents(row.AmountCents, "amountCents");
            var cardId = row.CreditCardId ?? defaultCreditCardId;
            var competenceMonth = !string.IsNullOrWhiteSpace(row.CompetenceMonth)
                ? Dates.AssertMonthKey(row.CompetenceMonth, "competenceMonth")
                : cardId.HasValue && cards.TryGetValue(cardId.Value, out var card)
                    ? CreditCardLogic.CalculateInvoiceMonth(row.TransactionDate, card.ClosingDay)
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
                CreditCardId: cardId,
                Source: "csv");
        }).ToList();

        return txRepo.CreateMany(drafts);
    }

    public string ExportMonthCsv(string month)
    {
        Dates.AssertMonthKey(month, "month");
        var items = txRepo.ListByFilter(new TransactionFilter(month));
        var cats = categoryReader.List();
        return CsvSerializer.SerializeTransactions(items, cats);
    }

    public string GetCsvTemplate() => CsvSerializer.GenerateTemplate();

    public Task<BackupFileInfo> CreateBackupAsync(string prefix, CancellationToken ct = default) =>
        backupStorage.CreateBackupAsync(prefix, ct);

    public async Task<(bool Created, BackupFileInfo? Backup)> CreateSnapshotAsync(bool force = false, CancellationToken ct = default)
    {
        var nowMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        if (!force && options.SnapshotCooldownMs > 0 && nowMs - _lastSnapshotMs < options.SnapshotCooldownMs)
            return (false, null);

        var backup = await backupStorage.CreateBackupAsync("snapshot", ct);
        _lastSnapshotMs = nowMs;
        return (true, backup);
    }

    public List<BackupFileInfo> ListBackups() => backupStorage.ListBackups();

    public string ResolveBackupPath(string filename) => backupStorage.ResolveBackupPath(filename);

    public Task<byte[]> ReadBackupBytesAsync(string filename, CancellationToken ct = default) =>
        backupStorage.ReadBackupBytesAsync(filename, ct);
}
