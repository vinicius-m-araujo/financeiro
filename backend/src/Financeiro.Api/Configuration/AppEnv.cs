namespace Financeiro.Api;

public sealed record AppEnv(
    int Port,
    string BindHost,
    string DatabasePath,
    string ClientDistPath,
    bool AutoBackupOnShutdown,
    string BackupDir,
    int BackupRetentionCount,
    long SnapshotCooldownMs,
    string TelegramBotToken,
    List<string> TelegramAllowedChatIds,
    int TelegramPollingTimeoutSec,
    string TelegramInboxUrl,
    string TelegramInboxSecret)
{
    public static AppEnv Load(string[]? args = null)
    {
        TryLoadDotEnv();

        var isContainer = string.Equals(Environment.GetEnvironmentVariable("DOTNET_RUNNING_IN_CONTAINER"), "true", StringComparison.OrdinalIgnoreCase);
        var enableLan = args?.Any(arg => string.Equals(arg, "--lan", StringComparison.OrdinalIgnoreCase)) == true;
        var baseDir = AppContext.BaseDirectory;
        var currentDir = Directory.GetCurrentDirectory();

        var defaultDatabasePath = ResolveDefaultDatabasePath(baseDir, currentDir);
        var databasePath = Path.GetFullPath(EnvOrDefault("DATABASE_PATH", defaultDatabasePath));
        var backupDirectory = Path.GetFullPath(EnvOrDefault("BACKUP_DIR", Path.Combine(Path.GetDirectoryName(databasePath)!, "backups")));

        var defaultClientDistPath = Path.Combine(baseDir, "wwwroot");
        if (!Directory.Exists(defaultClientDistPath))
            defaultClientDistPath = Path.Combine(currentDir, "wwwroot");
        var clientDistPath = Path.GetFullPath(EnvOrDefault("CLIENT_DIST_PATH", defaultClientDistPath));

        var allowedChatIds = (Environment.GetEnvironmentVariable("TELEGRAM_ALLOWED_CHAT_IDS") ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToList();

        var rawTimeoutSeconds = int.TryParse(Environment.GetEnvironmentVariable("TELEGRAM_POLLING_TIMEOUT_SEC"), out var parsedTimeout) ? parsedTimeout : 30;
        var retentionCount = int.TryParse(Environment.GetEnvironmentVariable("BACKUP_RETENTION_COUNT"), out var parsedRetention) ? Math.Max(1, parsedRetention) : 10;
        var snapshotCooldownMs = long.TryParse(Environment.GetEnvironmentVariable("BACKUP_SNAPSHOT_COOLDOWN_MS"), out var parsedCooldown) ? Math.Max(0, parsedCooldown) : 60_000;
        var port = int.TryParse(Environment.GetEnvironmentVariable("PORT"), out var parsedPort) ? parsedPort : 3000;

        var defaultBindHost = isContainer || enableLan ? "0.0.0.0" : "127.0.0.1";
        var bindHost = EnvOrDefault("BIND_HOST", defaultBindHost).Trim();

        return new AppEnv(
            port,
            bindHost,
            databasePath,
            clientDistPath,
            (Environment.GetEnvironmentVariable("AUTO_BACKUP_ON_SHUTDOWN") ?? "true") != "false",
            backupDirectory,
            retentionCount,
            snapshotCooldownMs,
            (Environment.GetEnvironmentVariable("TELEGRAM_BOT_TOKEN") ?? "").Trim(),
            allowedChatIds,
            Math.Clamp(rawTimeoutSeconds, 5, 60),
            (Environment.GetEnvironmentVariable("TELEGRAM_INBOX_URL") ?? "").Trim(),
            (Environment.GetEnvironmentVariable("TELEGRAM_INBOX_SECRET") ?? "").Trim());
    }

    private static string ResolveDefaultDatabasePath(string baseDir, string currentDir)
    {
        var devParentCandidate = Path.GetFullPath(Path.Combine(currentDir, "..", "..", "data", "financeiro.db"));
        if (File.Exists(devParentCandidate)) return devParentCandidate;

        var cwdCandidate = Path.GetFullPath(Path.Combine(currentDir, "data", "financeiro.db"));
        if (File.Exists(cwdCandidate)) return cwdCandidate;

        // Modo portátil (ex.: Financeiro.exe): sempre cria data/ ao lado do executável.
        return Path.GetFullPath(Path.Combine(baseDir, "data", "financeiro.db"));
    }

    private static string EnvOrDefault(string key, string fallback)
    {
        var value = Environment.GetEnvironmentVariable(key);
        return string.IsNullOrWhiteSpace(value) ? fallback : value;
    }

    private static void TryLoadDotEnv()
    {
        var startDirs = new[] { Directory.GetCurrentDirectory(), AppContext.BaseDirectory };
        foreach (var startDir in startDirs)
        {
            var directory = new DirectoryInfo(startDir);
            for (var level = 0; level < 5 && directory is not null; level++)
            {
                var candidatePath = Path.Combine(directory.FullName, ".env");
                if (File.Exists(candidatePath))
                {
                    foreach (var rawLine in File.ReadAllLines(candidatePath))
                    {
                        var line = rawLine.Trim();
                        if (line.Length == 0 || line.StartsWith('#')) continue;
                        var separatorIndex = line.IndexOf('=');
                        if (separatorIndex <= 0) continue;
                        var key = line[..separatorIndex].Trim();
                        var value = line[(separatorIndex + 1)..].Trim().Trim('"', '\'');
                        if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
                            Environment.SetEnvironmentVariable(key, value);
                    }
                    return;
                }
                directory = directory.Parent;
            }
        }
    }
}
