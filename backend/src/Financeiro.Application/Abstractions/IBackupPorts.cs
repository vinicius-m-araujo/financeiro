namespace Financeiro.Application;

public sealed record BackupFileInfo(string Filename, long SizeBytes, string CreatedAt);

public sealed class BackupOptions
{
    public string BackupDir { get; init; } = Path.GetFullPath("./data/backups");
    public int RetentionCount { get; init; } = 10;
    public long SnapshotCooldownMs { get; init; } = 60_000;
}

public interface IBackupProvider
{
    Task BackupToFileAsync(string destinationPath, CancellationToken ct = default);
}

public interface IBackupStorage
{
    Task<BackupFileInfo> CreateBackupAsync(string prefix, CancellationToken ct = default);
    List<BackupFileInfo> ListBackups();
    string ResolveBackupPath(string filename);
    Task<byte[]> ReadBackupBytesAsync(string filename, CancellationToken ct = default);
}
