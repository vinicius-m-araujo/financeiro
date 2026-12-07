import { desc, eq } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { installmentGroups, transactions } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import type { InstallmentGroupRecord, TransactionRecord } from '../../domain/types.js';
import type {
  CreateInstallmentGroupInput,
  InstallmentRepository,
} from '../ports/installment-repository.js';
import type { CreateTransactionInput } from '../ports/transaction-repository.js';

export class SqliteInstallmentRepository implements InstallmentRepository {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  listGroups(): InstallmentGroupRecord[] {
    return this.db
      .select()
      .from(installmentGroups)
      .orderBy(desc(installmentGroups.purchaseDate), desc(installmentGroups.id))
      .all();
  }

  findGroupById(id: number): InstallmentGroupRecord | null {
    return (
      this.db.select().from(installmentGroups).where(eq(installmentGroups.id, id)).get() ?? null
    );
  }

  createGroupWithTransactions(
    groupInput: CreateInstallmentGroupInput,
    installments: Omit<CreateTransactionInput, 'installmentGroupId'>[],
  ): { group: InstallmentGroupRecord; transactions: TransactionRecord[] } {
    return this.db.transaction((tx) => {
      const group = tx.insert(installmentGroups).values(groupInput).returning().get();

      const createdTransactions: TransactionRecord[] = installments.map((item) => {
        const row = tx
          .insert(transactions)
          .values({
            description: item.description,
            type: item.type,
            amountCents: item.amountCents,
            transactionDate: item.transactionDate,
            competenceMonth: item.competenceMonth,
            status: item.status,
            categoryId: item.categoryId,
            accountId: item.accountId,
            creditCardId: item.creditCardId,
            installmentGroupId: group.id,
            installmentNumber: item.installmentNumber ?? null,
            recurringRuleId: item.recurringRuleId ?? null,
            source: item.source ?? 'manual',
            notes: item.notes ?? null,
          })
          .returning()
          .get();
        return {
          ...row,
          installmentCount: group.installmentCount,
        };
      });

      return { group, transactions: createdTransactions };
    });
  }

  deleteGroup(id: number): boolean {
    const result = this.db.delete(installmentGroups).where(eq(installmentGroups.id, id)).run();
    return result.changes > 0;
  }
}
