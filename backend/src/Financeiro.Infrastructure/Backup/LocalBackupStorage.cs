using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Infrastructure;

public sealed class LocalBackupStorage(
    IBackupProvider backupProvider,
    IClock clock,
    BackupOptions options) : IBackupStorage
{
    public async Task<BackupFileInfo> CreateBackupAsync(string prefix, CancellationToken ct = default)
    {
        Directory.CreateDirectory(options.BackupDir);
        var stamp = DateTime.Now.ToString("yyyy-MM-dd_HH-mm-ss");
        var filename = $"financeiro-{prefix}-{stamp}.db";
        var fullPath = Path.Combine(options.BackupDir, filename);

        await backupProvider.BackupToFileAsync(fullPath, ct);
        PruneOldBackups();

        var info = new FileInfo(fullPath);
        return new BackupFileInfo(filename, info.Length, clock.NowIso());
    }

    public List<BackupFileInfo> ListBackups()
    {
        if (!Directory.Exists(options.BackupDir)) return [];
        return Directory.GetFiles(options.BackupDir, "*.db")
            .Select(p => new FileInfo(p))
            .OrderByDescending(f => f.LastWriteTimeUtc)
            .Select(f => new BackupFileInfo(f.Name, f.Length, f.LastWriteTimeUtc.ToString("O")))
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

    public Task<byte[]> ReadBackupBytesAsync(string filename, CancellationToken ct = default) =>
        File.ReadAllBytesAsync(ResolveBackupPath(filename), ct);

    private void PruneOldBackups()
    {
        var files = Directory.GetFiles(options.BackupDir, "*.db")
            .Select(p => new FileInfo(p))
            .OrderByDescending(f => f.LastWriteTimeUtc)
            .ToList();

        foreach (var file in files.Skip(Math.Max(1, options.RetentionCount)))
        {
            try { file.Delete(); } catch { /* ignore */ }
        }
    }
}
