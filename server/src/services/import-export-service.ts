import type { Clock } from '../domain/clock.js';
import { calculateInvoiceMonth } from '../domain/credit-card.js';
import {
  type CsvColumnMapping,
  type CsvParseResult,
  type CsvStatementParser,
  generateCsvTemplate,
  serializeTransactionsToCsv,
} from '../domain/csv-parser.js';
import { assertMonthKey, monthKeyFromDate } from '../domain/dates.js';
import { NotFoundError, ValidationError } from '../domain/errors.js';
import type { TransactionRecord, TransactionStatus } from '../domain/types.js';
import type { AccountReader } from '../repositories/ports/account-repository.js';
import type { DatabaseBackupProvider } from '../repositories/ports/backup-provider.js';
import type { CategoryReader } from '../repositories/ports/category-repository.js';
import type { CreditCardReader } from '../repositories/ports/credit-card-repository.js';
import type { TransactionRepository } from '../repositories/ports/transaction-repository.js';

export interface CsvImportOptions {
  csvText: string;
  parserId?: string;
  mapping?: CsvColumnMapping;
  status?: TransactionStatus;
  categoryId?: number | null;
  accountId?: number | null;
  creditCardId?: number | null;
  competenceMonth?: string;
}

export class ImportExportService {
  private readonly parsers: Map<string, CsvStatementParser>;

  constructor(
    parsers: CsvStatementParser[],
    private readonly transactionRepo: TransactionRepository,
    private readonly categoryReader: CategoryReader,
    private readonly accountReader: AccountReader,
    private readonly cardReader: CreditCardReader,
    private readonly backupProvider: DatabaseBackupProvider,
    private readonly clock: Clock,
  ) {
    this.parsers = new Map(parsers.map((p) => [p.id, p]));
  }

  private resolveParser(parserId?: string): CsvStatementParser {
    const id = parserId ?? 'generic-br';
    const parser = this.parsers.get(id);
    if (!parser) {
      throw new ValidationError(`Parser CSV "${id}" não suportado.`);
    }
    return parser;
  }

  previewCsv(csvText: string, parserId?: string, mapping?: CsvColumnMapping): CsvParseResult {
    return this.resolveParser(parserId).parse(csvText, mapping);
  }

  importCsv(options: CsvImportOptions): { importedCount: number; transactions: TransactionRecord[] } {
    const parsed = this.previewCsv(options.csvText, options.parserId, options.mapping);
    if (parsed.rows.length === 0) {
      throw new ValidationError('Nenhuma linha válida encontrada para importação.');
    }

    const categoryId = options.categoryId ?? null;
    if (categoryId !== null && !this.categoryReader.findById(categoryId)) {
      throw new NotFoundError('Categoria informada não encontrada.');
    }

    const accountId = options.accountId ?? null;
    if (accountId !== null && !this.accountReader.findById(accountId)) {
      throw new NotFoundError('Conta informada não encontrada.');
    }

    const creditCardId = options.creditCardId ?? null;
    let cardClosingDay: number | null = null;
    if (creditCardId !== null) {
      const card = this.cardReader.findById(creditCardId);
      if (!card) throw new NotFoundError('Cartão informado não encontrado.');
      cardClosingDay = card.closingDay;
    }

    const explicitMonth = options.competenceMonth
      ? assertMonthKey(options.competenceMonth, 'competenceMonth')
      : null;
    const status = options.status ?? 'paid';

    const inputs = parsed.rows.map((row) => ({
      description: row.description,
      type: row.type,
      amountCents: row.amountCents,
      transactionDate: row.transactionDate,
      competenceMonth:
        explicitMonth ??
        (cardClosingDay !== null
          ? calculateInvoiceMonth(row.transactionDate, cardClosingDay)
          : monthKeyFromDate(row.transactionDate)),
      status,
      categoryId,
      accountId,
      creditCardId,
      source: 'csv' as const,
      notes: `Importado via CSV (linha ${row.lineNumber})`,
    }));

    const transactions = this.transactionRepo.createMany(inputs);
    return { importedCount: transactions.length, transactions };
  }

  exportMonthCsv(monthParam?: string): { filename: string; content: string } {
    const month = monthParam ? assertMonthKey(monthParam, 'month') : this.clock.currentMonthKey();
    const items = this.transactionRepo.listByFilter({ month });
    const categories = this.categoryReader.list();
    return {
      filename: `financeiro-${month}.csv`,
      content: serializeTransactionsToCsv(items, categories),
    };
  }

  getCsvTemplate(): { filename: string; content: string } {
    return {
      filename: 'modelo-importacao-financeiro.csv',
      content: generateCsvTemplate(),
    };
  }

  async createBackup(): Promise<{ filename: string; data: Buffer }> {
    const data = await this.backupProvider.createBackupBuffer();
    const date = this.clock.todayDateKey();
    return {
      filename: `financeiro-backup-${date}.db`,
      data,
    };
  }
}
