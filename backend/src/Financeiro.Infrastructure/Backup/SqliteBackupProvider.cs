using Financeiro.Application;
using Microsoft.Data.Sqlite;

namespace Financeiro.Infrastructure;

public sealed class SqliteBackupProvider(string databasePath) : IBackupProvider
{
    public Task BackupToFileAsync(string destinationPath, CancellationToken ct = default)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(destinationPath)!);
        using var source = new SqliteConnection($"Data Source={databasePath};Mode=ReadOnly");
        using var dest = new SqliteConnection($"Data Source={destinationPath}");
        source.Open();
        dest.Open();
        source.BackupDatabase(dest);
        return Task.CompletedTask;
    }
}
