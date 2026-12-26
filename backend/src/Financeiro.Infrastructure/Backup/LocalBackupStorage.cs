using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Infrastructure;

public sealed class LocalBackupStorage(
    IBackupProvider backupProvider,
    IClock clock,
    BackupOptions options) : IBackupStorage
{
    public async Task<BackupFileInfo> CreateBackupAsync(string prefix, CancellationToken cancellationToken = default)
    {
        Directory.CreateDirectory(options.BackupDir);
        var timestamp = DateTime.Now.ToString("yyyy-MM-dd_HH-mm-ss");
        var filename = $"financeiro-{prefix}-{timestamp}.db";
        var fullPath = Path.Combine(options.BackupDir, filename);

        await backupProvider.BackupToFileAsync(fullPath, cancellationToken);
        PruneOldBackups();

        var fileInfo = new FileInfo(fullPath);
        return new BackupFileInfo(filename, fileInfo.Length, clock.NowIso());
    }

    public List<BackupFileInfo> ListBackups()
    {
        if (!Directory.Exists(options.BackupDir)) return [];
        return Directory.GetFiles(options.BackupDir, "*.db")
            .Select(filePath => new FileInfo(filePath))
            .OrderByDescending(fileInfo => fileInfo.LastWriteTimeUtc)
            .Select(fileInfo => new BackupFileInfo(fileInfo.Name, fileInfo.Length, fileInfo.LastWriteTimeUtc.ToString("O")))
            .ToList();
    }

    public string ResolveBackupPath(string filename)
    {
        if (string.IsNullOrWhiteSpace(filename) || filename.Contains("..") || filename.Contains('/') || filename.Contains('\\') || !filename.EndsWith(".db"))
            throw new ValidationError("Nome de backup inválido.");
        var fullPath = Path.Combine(options.BackupDir, filename);
        if (!File.Exists(fullPath)) throw new NotFoundError("Arquivo de backup não encontrado.");
        return fullPath;
    }

    public Task<byte[]> ReadBackupBytesAsync(string filename, CancellationToken cancellationToken = default) =>
        File.ReadAllBytesAsync(ResolveBackupPath(filename), cancellationToken);

    private void PruneOldBackups()
    {
        var backupFiles = Directory.GetFiles(options.BackupDir, "*.db")
            .Select(filePath => new FileInfo(filePath))
            .OrderByDescending(fileInfo => fileInfo.LastWriteTimeUtc)
            .ToList();

        foreach (var oldFile in backupFiles.Skip(Math.Max(1, options.RetentionCount)))
        {
            try { oldFile.Delete(); } catch { /* ignore */ }
        }
    }
}
