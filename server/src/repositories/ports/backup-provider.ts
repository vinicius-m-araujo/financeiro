export interface SavedBackupInfo {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

export interface DatabaseBackupProvider {
  createBackupBuffer(): Promise<Buffer>;
  saveBackupToDirectory(
    dir: string,
    filename: string,
    retentionCount: number,
  ): Promise<SavedBackupInfo>;
  listBackups(dir: string): Promise<SavedBackupInfo[]>;
  readBackupFile(dir: string, filename: string): Promise<Buffer | null>;
}
