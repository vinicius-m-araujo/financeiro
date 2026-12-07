export interface DatabaseBackupProvider {
  createBackupBuffer(): Promise<Buffer>;
}
