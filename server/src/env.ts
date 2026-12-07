import path from 'node:path';

const databasePath = path.resolve(
  process.env.DATABASE_PATH ?? path.resolve(import.meta.dirname, '../../../data/financeiro.db'),
);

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
};
