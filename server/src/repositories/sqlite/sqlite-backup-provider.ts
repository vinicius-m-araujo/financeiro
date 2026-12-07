import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';
import type { DatabaseBackupProvider } from '../ports/backup-provider.js';

export class SqliteBackupProvider implements DatabaseBackupProvider {
  constructor(private readonly sqlite: Database.Database) {}

  async createBackupBuffer(): Promise<Buffer> {
    const tempFile = path.join(os.tmpdir(), `financeiro-backup-${Date.now()}.db`);
    try {
      await this.sqlite.backup(tempFile);
      return await fs.readFile(tempFile);
    } finally {
      await fs.rm(tempFile, { force: true }).catch(() => undefined);
    }
  }
}
