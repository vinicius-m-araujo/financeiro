using Financeiro.Application;
using Financeiro.Domain;
using Xunit;

namespace Financeiro.Tests.Application;

public sealed class ImportExportServiceTests
{
    private sealed class InMemoryBackupStorage : IBackupStorage
    {
        public List<BackupFileInfo> Created { get; } = [];

        public Task<BackupFileInfo> CreateBackupAsync(string prefix, CancellationToken ct = default)
        {
            var info = new BackupFileInfo($"financeiro-{prefix}-{Created.Count + 1}.db", 1024, "2026-12-25T12:00:00.000Z");
            Created.Add(info);
            return Task.FromResult(info);
        }

        public List<BackupFileInfo> ListBackups() => [.. Created];

        public string ResolveBackupPath(string filename) => $"/virtual/{filename}";

        public Task<byte[]> ReadBackupBytesAsync(string filename, CancellationToken ct = default) =>
            Task.FromResult(new byte[] { 1, 2, 3 });
    }

    private sealed class StubCategoryReader : ICategoryReader
    {
        public List<CategoryRecord> List() => [];
        public CategoryRecord? FindById(long id) => null;
        public int Count() => 0;
    }

    private sealed class StubAccountReader : IAccountReader
    {
        public List<AccountRecord> List(bool includeArchived = false) => [];
        public AccountRecord? FindById(long id) => null;
    }

    private sealed class StubCardReader : ICreditCardReader
    {
        public List<CreditCardRecord> List(bool includeArchived = false) => [];
        public CreditCardRecord? FindById(long id) => null;
    }

    private sealed class StubTxRepo : ITransactionRepository
    {
        public List<TransactionRecord> ListByFilter(TransactionFilter filter) => [];
        public List<TransactionRecord> ListByMonthRange(string startMonth, string endMonth) => [];
        public TransactionRecord? FindById(long id) => null;
        public TransactionRecord? FindByRecurringRuleAndMonth(long ruleId, string month) => null;
        public TransactionRecord Create(CreateTransactionData data) => throw new NotImplementedException();
        public List<TransactionRecord> CreateMany(IReadOnlyList<CreateTransactionData> data) => [];
        public TransactionRecord? Update(long id, UpdateTransactionData patch) => null;
        public TransactionRecord? UpdateStatus(long id, string status) => null;
        public int UpdatePendingByRecurringRule(long ruleId, string fromMonth, RecurringRulePatch patch) => 0;
        public bool Delete(long id) => false;
        public int MarkCardInvoicePaid(long creditCardId, string month) => 0;
    }

    [Fact]
    public async Task CreateSnapshotAsync_RespectsCooldownAndForceFlagWithoutTouchingDisk()
    {
        var storage = new InMemoryBackupStorage();
        var service = new ImportExportService(
            [new GenericBrazilianCsvParser()],
            new StubTxRepo(),
            new StubCategoryReader(),
            new StubAccountReader(),
            new StubCardReader(),
            storage,
            new BackupOptions { SnapshotCooldownMs = 60_000 });

        var first = await service.CreateSnapshotAsync();
        var second = await service.CreateSnapshotAsync();
        var forced = await service.CreateSnapshotAsync(force: true);

        Assert.True(first.Created);
        Assert.False(second.Created);
        Assert.True(forced.Created);
        Assert.Equal(2, storage.Created.Count);
    }
}
