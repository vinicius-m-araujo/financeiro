import { and, desc, eq, gte, lte, type SQL } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { installmentGroups, transactions } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import { buildDateInMonth } from '../../domain/dates.js';
import type { TransactionRecord, TransactionStatus } from '../../domain/types.js';
import type {
  CreateTransactionInput,
  PropagateRecurringTransactionInput,
  TransactionFilter,
  TransactionRepository,
  UpdateTransactionInput,
} from '../ports/transaction-repository.js';

function mapTransactionRow(
  row: typeof transactions.$inferSelect,
  installmentCount: number | null,
): TransactionRecord {
  return {
    ...row,
    installmentCount,
  };
}

export class SqliteTransactionRepository implements TransactionRepository {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  private queryWithInstallments(whereClause?: SQL): TransactionRecord[] {
    const baseQuery = this.db
      .select({
        transaction: transactions,
        installmentCount: installmentGroups.installmentCount,
      })
      .from(transactions)
      .leftJoin(installmentGroups, eq(transactions.installmentGroupId, installmentGroups.id));

    const rows = whereClause
      ? baseQuery.where(whereClause).orderBy(desc(transactions.transactionDate), desc(transactions.id)).all()
      : baseQuery.orderBy(desc(transactions.transactionDate), desc(transactions.id)).all();

    return rows.map((row) => mapTransactionRow(row.transaction, row.installmentCount ?? null));
  }

  listByFilter(filter: TransactionFilter): TransactionRecord[] {
    const conditions: SQL[] = [eq(transactions.competenceMonth, filter.month)];

    if (filter.type) conditions.push(eq(transactions.type, filter.type));
    if (filter.status) conditions.push(eq(transactions.status, filter.status));
    if (filter.categoryId !== undefined) conditions.push(eq(transactions.categoryId, filter.categoryId));
    if (filter.accountId !== undefined) conditions.push(eq(transactions.accountId, filter.accountId));
    if (filter.creditCardId !== undefined) {
      conditions.push(eq(transactions.creditCardId, filter.creditCardId));
    }

    return this.queryWithInstallments(and(...conditions));
  }

  listByMonthRange(startMonth: string, endMonth: string): TransactionRecord[] {
    return this.queryWithInstallments(
      and(
        gte(transactions.competenceMonth, startMonth),
        lte(transactions.competenceMonth, endMonth),
      ),
    );
  }

  findById(id: number): TransactionRecord | null {
    const rows = this.queryWithInstallments(eq(transactions.id, id));
    return rows[0] ?? null;
  }

  findByRecurringRuleAndMonth(recurringRuleId: number, competenceMonth: string): TransactionRecord | null {
    const rows = this.queryWithInstallments(
      and(
        eq(transactions.recurringRuleId, recurringRuleId),
        eq(transactions.competenceMonth, competenceMonth),
      ),
    );
    return rows[0] ?? null;
  }

  create(input: CreateTransactionInput): TransactionRecord {
    const inserted = this.db
      .insert(transactions)
      .values({
        description: input.description,
        type: input.type,
        amountCents: input.amountCents,
        transactionDate: input.transactionDate,
        competenceMonth: input.competenceMonth,
        status: input.status,
        categoryId: input.categoryId,
        accountId: input.accountId,
        creditCardId: input.creditCardId,
        installmentGroupId: input.installmentGroupId ?? null,
        installmentNumber: input.installmentNumber ?? null,
        recurringRuleId: input.recurringRuleId ?? null,
        source: input.source ?? 'manual',
        notes: input.notes ?? null,
      })
      .returning()
      .get();

    return this.findById(inserted.id) ?? mapTransactionRow(inserted, null);
  }

  createMany(inputs: CreateTransactionInput[]): TransactionRecord[] {
    if (inputs.length === 0) return [];

    return this.db.transaction((tx) => {
      const createdIds: number[] = [];
      for (const input of inputs) {
        const inserted = tx
          .insert(transactions)
          .values({
            description: input.description,
            type: input.type,
            amountCents: input.amountCents,
            transactionDate: input.transactionDate,
            competenceMonth: input.competenceMonth,
            status: input.status,
            categoryId: input.categoryId,
            accountId: input.accountId,
            creditCardId: input.creditCardId,
            installmentGroupId: input.installmentGroupId ?? null,
            installmentNumber: input.installmentNumber ?? null,
            recurringRuleId: input.recurringRuleId ?? null,
            source: input.source ?? 'manual',
            notes: input.notes ?? null,
          })
          .returning({ id: transactions.id })
          .get();
        createdIds.push(inserted.id);
      }
      return createdIds.map((id) => this.findById(id)!);
    });
  }

  update(id: number, input: UpdateTransactionInput): TransactionRecord | null {
    const updated = this.db
      .update(transactions)
      .set(input)
      .where(eq(transactions.id, id))
      .returning()
      .get();
    if (!updated) return null;
    return this.findById(updated.id);
  }

  updateStatus(id: number, status: TransactionStatus): TransactionRecord | null {
    return this.update(id, { status });
  }

  markCardInvoicePaid(creditCardId: number, competenceMonth: string): number {
    const result = this.db
      .update(transactions)
      .set({ status: 'paid' })
      .where(
        and(
          eq(transactions.creditCardId, creditCardId),
          eq(transactions.competenceMonth, competenceMonth),
          eq(transactions.status, 'pending'),
        ),
      )
      .run();
    return result.changes;
  }

  updatePendingByRecurringRule(
    recurringRuleId: number,
    fromMonth: string,
    input: PropagateRecurringTransactionInput,
  ): number {
    const rows = this.db
      .select({
        id: transactions.id,
        competenceMonth: transactions.competenceMonth,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.recurringRuleId, recurringRuleId),
          eq(transactions.status, 'pending'),
          gte(transactions.competenceMonth, fromMonth),
        ),
      )
      .all();

    if (rows.length === 0) return 0;

    return this.db.transaction((tx) => {
      let updatedCount = 0;
      const sharedPatch: UpdateTransactionInput = {};
      if (input.description !== undefined) sharedPatch.description = input.description;
      if (input.type !== undefined) sharedPatch.type = input.type;
      if (input.amountCents !== undefined) sharedPatch.amountCents = input.amountCents;
      if (input.categoryId !== undefined) sharedPatch.categoryId = input.categoryId;
      if (input.accountId !== undefined) sharedPatch.accountId = input.accountId;
      if (input.creditCardId !== undefined) sharedPatch.creditCardId = input.creditCardId;

      for (const row of rows) {
        const rowPatch: UpdateTransactionInput = { ...sharedPatch };
        if (input.dayOfMonth !== undefined) {
          rowPatch.transactionDate = buildDateInMonth(row.competenceMonth, input.dayOfMonth);
        }
        if (Object.keys(rowPatch).length === 0) continue;
        const res = tx
          .update(transactions)
          .set(rowPatch)
          .where(eq(transactions.id, row.id))
          .run();
        updatedCount += res.changes;
      }

      return updatedCount;
    });
  }

  deletePendingByRecurringRule(recurringRuleId: number): number {
    const result = this.db
      .delete(transactions)
      .where(
        and(
          eq(transactions.recurringRuleId, recurringRuleId),
          eq(transactions.status, 'pending'),
        ),
      )
      .run();
    return result.changes;
  }

  delete(id: number): boolean {
    const result = this.db.delete(transactions).where(eq(transactions.id, id)).run();
    return result.changes > 0;
  }
}
