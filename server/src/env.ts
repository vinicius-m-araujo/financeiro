import fs from 'node:fs';
import path from 'node:path';

const rootEnvPath = path.resolve(import.meta.dirname, '../../.env');
if (fs.existsSync(rootEnvPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(rootEnvPath);
}

const databasePath = path.resolve(
  process.env.DATABASE_PATH ?? path.resolve(import.meta.dirname, '../../../data/financeiro.db'),
);

const telegramAllowedChatIds = (process.env.TELEGRAM_ALLOWED_CHAT_IDS ?? '')
  .split(',')
  .map((id) => id.trim())
  .filter(Boolean);

const rawPollingTimeout = Number(process.env.TELEGRAM_POLLING_TIMEOUT_SEC ?? 30);
const telegramPollingTimeoutSec = Number.isFinite(rawPollingTimeout)
  ? Math.min(60, Math.max(5, Math.round(rawPollingTimeout)))
  : 30;

export const env = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databasePath,
  clientDistPath: path.resolve(
    process.env.CLIENT_DIST_PATH ?? path.resolve(import.meta.dirname, '../../client/dist'),
  ),
  autoBackupOnShutdown: (process.env.AUTO_BACKUP_ON_SHUTDOWN ?? 'true') !== 'false',
  backupDir: path.resolve(process.env.BACKUP_DIR ?? path.join(path.dirname(databasePath), 'backups')),
  backupRetentionCount: Math.max(1, Number(process.env.BACKUP_RETENTION_COUNT ?? 10)),
  snapshotCooldownMs: Math.max(0, Number(process.env.BACKUP_SNAPSHOT_COOLDOWN_MS ?? 60_000)),
  telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN ?? '').trim(),
  telegramAllowedChatIds,
  telegramPollingTimeoutSec,
  telegramInboxUrl: (process.env.TELEGRAM_INBOX_URL ?? '').trim(),
  telegramInboxSecret: (process.env.TELEGRAM_INBOX_SECRET ?? '').trim(),
};
