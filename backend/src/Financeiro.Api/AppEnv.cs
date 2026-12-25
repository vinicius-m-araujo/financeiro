namespace Financeiro.Api;

public sealed record AppEnv(
    int Port,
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
    public static AppEnv Load()
    {
        TryLoadDotEnv();

        var defaultDb = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "..", "data", "financeiro.db"));
        if (!File.Exists(defaultDb))
            defaultDb = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "data", "financeiro.db"));

        var dbPath = Path.GetFullPath(EnvOrDefault("DATABASE_PATH", defaultDb));
        var backupDir = Path.GetFullPath(EnvOrDefault("BACKUP_DIR", Path.Combine(Path.GetDirectoryName(dbPath)!, "backups")));
        var clientDist = Path.GetFullPath(EnvOrDefault("CLIENT_DIST_PATH", Path.Combine(Directory.GetCurrentDirectory(), "wwwroot")));

        var allowed = (Environment.GetEnvironmentVariable("TELEGRAM_ALLOWED_CHAT_IDS") ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToList();

        var rawTimeout = int.TryParse(Environment.GetEnvironmentVariable("TELEGRAM_POLLING_TIMEOUT_SEC"), out var t) ? t : 30;
        var retention = int.TryParse(Environment.GetEnvironmentVariable("BACKUP_RETENTION_COUNT"), out var r) ? Math.Max(1, r) : 10;
        var cooldown = long.TryParse(Environment.GetEnvironmentVariable("BACKUP_SNAPSHOT_COOLDOWN_MS"), out var c) ? Math.Max(0, c) : 60_000;
        var port = int.TryParse(Environment.GetEnvironmentVariable("PORT"), out var p) ? p : 3000;

        return new AppEnv(
            port,
            dbPath,
            clientDist,
            (Environment.GetEnvironmentVariable("AUTO_BACKUP_ON_SHUTDOWN") ?? "true") != "false",
            backupDir,
            retention,
            cooldown,
            (Environment.GetEnvironmentVariable("TELEGRAM_BOT_TOKEN") ?? "").Trim(),
            allowed,
            Math.Clamp(rawTimeout, 5, 60),
            (Environment.GetEnvironmentVariable("TELEGRAM_INBOX_URL") ?? "").Trim(),
            (Environment.GetEnvironmentVariable("TELEGRAM_INBOX_SECRET") ?? "").Trim());
    }

    private static string EnvOrDefault(string key, string fallback)
    {
        var v = Environment.GetEnvironmentVariable(key);
        return string.IsNullOrWhiteSpace(v) ? fallback : v;
    }

    private static void TryLoadDotEnv()
    {
        var dir = new DirectoryInfo(Directory.GetCurrentDirectory());
        for (var i = 0; i < 5 && dir is not null; i++)
        {
            var candidate = Path.Combine(dir.FullName, ".env");
            if (File.Exists(candidate))
            {
                foreach (var rawLine in File.ReadAllLines(candidate))
                {
                    var line = rawLine.Trim();
                    if (line.Length == 0 || line.StartsWith('#')) continue;
                    var eq = line.IndexOf('=');
                    if (eq <= 0) continue;
                    var key = line[..eq].Trim();
                    var val = line[(eq + 1)..].Trim().Trim('"', '\'');
                    if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
                        Environment.SetEnvironmentVariable(key, val);
                }
                return;
            }
            dir = dir.Parent;
        }
    }
}
