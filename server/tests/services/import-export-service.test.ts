import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Clock } from '../../src/domain/clock.js';
import { GenericBrazilianCsvParser } from '../../src/domain/csv-parser.js';
import { ValidationError } from '../../src/domain/errors.js';
import type {
  CreditCardRecord,
  TransactionRecord,
  TransactionStatus,
} from '../../src/domain/types.js';
import type { AccountReader } from '../../src/repositories/ports/account-repository.js';
import type {
  DatabaseBackupProvider,
  SavedBackupInfo,
} from '../../src/repositories/ports/backup-provider.js';
import type { CategoryReader } from '../../src/repositories/ports/category-repository.js';
import type { CreditCardReader } from '../../src/repositories/ports/credit-card-repository.js';
import type {
  CreateTransactionInput,
  TransactionRepository,
  UpdateTransactionInput,
} from '../../src/repositories/ports/transaction-repository.js';
import { ImportExportService } from '../../src/services/import-export-service.js';

class FakeTxRepo implements TransactionRepository {
  private seq = 1;
  readonly items: TransactionRecord[] = [];
  listByFilter = () => this.items;
  listByMonthRange = () => this.items;
  findById = (id: number) => this.items.find((i) => i.id === id) ?? null;
  findByRecurringRuleAndMonth = () => null;
  create(input: CreateTransactionInput): TransactionRecord {
    const item: TransactionRecord = {
      id: this.seq++,
      ...input,
      installmentGroupId: null,
      installmentNumber: null,
      installmentCount: null,
      recurringRuleId: null,
      source: input.source ?? 'csv',
      notes: input.notes ?? null,
      createdAt: '',
    };
    this.items.push(item);
    return item;
  }
  createMany = (inputs: CreateTransactionInput[]) => inputs.map((i) => this.create(i));
  update = (_id: number, _u: UpdateTransactionInput) => null;
  updateStatus = (_id: number, _s: TransactionStatus) => null;
  markCardInvoicePaid = () => 0;
  updatePendingByRecurringRule = () => 0;
  deletePendingByRecurringRule = () => 0;
  delete = () => false;
}

class FakeBackupProvider implements DatabaseBackupProvider {
  readonly saved: Array<{ dir: string; filename: string; retentionCount: number }> = [];

  async createBackupBuffer(): Promise<Buffer> {
    return Buffer.from('SQLite format 3');
  }

  async saveBackupToDirectory(
    dir: string,
    filename: string,
    retentionCount: number,
  ): Promise<SavedBackupInfo> {
    this.saved.push({ dir, filename, retentionCount });
    return {
      filename,
      sizeBytes: 4096,
      createdAt: '2026-12-07T21:00:00.000Z',
    };
  }

  async listBackups(): Promise<SavedBackupInfo[]> {
    return [];
  }

  async readBackupFile(): Promise<Buffer | null> {
    return null;
  }
}

describe('ImportExportService', () => {
  it('importa linhas CSV calculando competência do cartão pelo dia de fechamento', () => {
    const txRepo = new FakeTxRepo();
    const catReader: CategoryReader = { list: () => [], findById: () => null, count: () => 0 };
    const accReader: AccountReader = { list: () => [], findById: () => null };
    const cardReader: CreditCardReader = {
      list: () => [],
      findById: (id): CreditCardRecord | null =>
        id === 1
          ? {
              id: 1,
              name: 'Nubank',
              closingDay: 10,
              dueDay: 17,
              limitCents: null,
              color: '#8b5cf6',
              isArchived: false,
              createdAt: '',
            }
          : null,
    };
    const fakeClock: Clock = {
      todayDateKey: () => '2026-12-07',
      currentMonthKey: () => '2026-12',
      nowIso: () => '2026-12-07T21:00:00.000Z',
    };

    const service = new ImportExportService(
      [new GenericBrazilianCsvParser()],
      txRepo,
      catReader,
      accReader,
      cardReader,
      new FakeBackupProvider(),
      fakeClock,
    );

    const csv = ['Data;Descrição;Valor', '08/12/2026;Padaria;-25,00', '12/12/2026;Farmácia;-80,00'].join(
      '\n',
    );
    const result = service.importCsv({ csvText: csv, creditCardId: 1 });

    assert.equal(result.importedCount, 2);
    assert.equal(result.transactions[0].competenceMonth, '2026-12');
    assert.equal(result.transactions[1].competenceMonth, '2027-01');
  });

  it('gera backup no shutdown e respeita cooldown em snapshots salvo quando force=true', async () => {
    let nowIso = '2026-12-07T21:00:00.000Z';
    const clock: Clock = {
      todayDateKey: () => '2026-12-07',
      currentMonthKey: () => '2026-12',
      nowIso: () => nowIso,
    };
    const backupProvider = new FakeBackupProvider();
    const catReader: CategoryReader = { list: () => [], findById: () => null, count: () => 0 };
    const accReader: AccountReader = { list: () => [], findById: () => null };
    const cardReader: CreditCardReader = { list: () => [], findById: () => null };

    const service = new ImportExportService(
      [new GenericBrazilianCsvParser()],
      new FakeTxRepo(),
      catReader,
      accReader,
      cardReader,
      backupProvider,
      clock,
      {
        backupDir: '/tmp/backups',
        retentionCount: 5,
        snapshotCooldownMs: 60_000,
      },
    );

    const shutdown = await service.createShutdownBackup();
    assert.equal(shutdown.filename, 'financeiro-shutdown-2026-12-07_21-00-00.db');

    const firstSnap = await service.createSnapshotIfNeeded(false);
    assert.equal(firstSnap.created, true);

    nowIso = '2026-12-07T21:00:10.000Z';
    const skippedSnap = await service.createSnapshotIfNeeded(false);
    assert.equal(skippedSnap.created, false);

    const forcedSnap = await service.createSnapshotIfNeeded(true);
    assert.equal(forcedSnap.created, true);

    await assert.rejects(() => service.getSavedBackupBuffer('../secret.db'), ValidationError);
  });
});
