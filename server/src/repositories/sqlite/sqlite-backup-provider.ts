import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';
import type { DatabaseBackupProvider, SavedBackupInfo } from '../ports/backup-provider.js';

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

  async saveBackupToDirectory(
    dir: string,
    filename: string,
    retentionCount: number,
  ): Promise<SavedBackupInfo> {
    await fs.mkdir(dir, { recursive: true });
    const targetPath = path.join(dir, filename);
    await this.sqlite.backup(targetPath);
    const stats = await fs.stat(targetPath);

    await this.pruneOldBackups(dir, retentionCount);

    return {
      filename,
      sizeBytes: stats.size,
      createdAt: stats.mtime.toISOString(),
    };
  }

  async listBackups(dir: string): Promise<SavedBackupInfo[]> {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      const dbFiles = entries.filter((e) => e.isFile() && e.name.endsWith('.db'));
      const infos = await Promise.all(
        dbFiles.map(async (entry) => {
          const stats = await fs.stat(path.join(dir, entry.name));
          return {
            filename: entry.name,
            sizeBytes: stats.size,
            createdAt: stats.mtime.toISOString(),
          };
        }),
      );
      return infos.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }

  async readBackupFile(dir: string, filename: string): Promise<Buffer | null> {
    const safeName = path.basename(filename);
    if (!safeName.endsWith('.db') || safeName !== filename) {
      return null;
    }
    try {
      return await fs.readFile(path.join(dir, safeName));
    } catch {
      return null;
    }
  }

  private async pruneOldBackups(dir: string, retentionCount: number): Promise<void> {
    const backups = await this.listBackups(dir);
    if (backups.length <= retentionCount) return;

    const toDelete = backups.slice(retentionCount);
    await Promise.all(
      toDelete.map((item) => fs.rm(path.join(dir, item.filename), { force: true }).catch(() => undefined)),
    );
  }
}
