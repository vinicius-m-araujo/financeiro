import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NotFoundError, ValidationError } from '../../src/domain/errors.js';
import type {
  AccountRecord,
  CategoryRecord,
  TransactionRecord,
  TransactionStatus,
} from '../../src/domain/types.js';
import type { AccountReader } from '../../src/repositories/ports/account-repository.js';
import type { CategoryReader } from '../../src/repositories/ports/category-repository.js';
import type {
  CreateTransactionInput,
  TransactionFilter,
  TransactionRepository,
  UpdateTransactionInput,
} from '../../src/repositories/ports/transaction-repository.js';
import { TransactionService } from '../../src/services/transaction-service.js';

class InMemoryTransactionRepo implements TransactionRepository {
  private seq = 1;
  readonly items: TransactionRecord[] = [];

  listByFilter(filter: TransactionFilter): TransactionRecord[] {
    return this.items.filter((item) => {
      if (item.competenceMonth !== filter.month) return false;
      if (filter.type && item.type !== filter.type) return false;
      if (filter.status && item.status !== filter.status) return false;
      if (filter.categoryId !== undefined && item.categoryId !== filter.categoryId) return false;
      if (filter.accountId !== undefined && item.accountId !== filter.accountId) return false;
      if (filter.creditCardId !== undefined && item.creditCardId !== filter.creditCardId) return false;
      return true;
    });
  }

  listByMonthRange(startMonth: string, endMonth: string): TransactionRecord[] {
    return this.items.filter(
      (item) => item.competenceMonth >= startMonth && item.competenceMonth <= endMonth,
    );
  }

  findById(id: number): TransactionRecord | null {
    return this.items.find((item) => item.id === id) ?? null;
  }

  findByRecurringRuleAndMonth(ruleId: number, month: string): TransactionRecord | null {
    return (
      this.items.find(
        (item) => item.recurringRuleId === ruleId && item.competenceMonth === month,
      ) ?? null
    );
  }

  create(input: CreateTransactionInput): TransactionRecord {
    const record: TransactionRecord = {
      id: this.seq++,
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
      installmentCount: null,
      recurringRuleId: input.recurringRuleId ?? null,
      source: input.source ?? 'manual',
      notes: input.notes ?? null,
      createdAt: '2026-12-07T00:00:00.000Z',
    };
    this.items.push(record);
    return record;
  }

  createMany(inputs: CreateTransactionInput[]): TransactionRecord[] {
    return inputs.map((input) => this.create(input));
  }

  update(id: number, input: UpdateTransactionInput): TransactionRecord | null {
    const idx = this.items.findIndex((item) => item.id === id);
    if (idx === -1) return null;
    this.items[idx] = { ...this.items[idx], ...input };
    return this.items[idx];
  }

  updateStatus(id: number, status: TransactionStatus): TransactionRecord | null {
    return this.update(id, { status });
  }

  markCardInvoicePaid(creditCardId: number, competenceMonth: string): number {
    let changed = 0;
    for (const item of this.items) {
      if (
        item.creditCardId === creditCardId &&
        item.competenceMonth === competenceMonth &&
        item.status === 'pending'
      ) {
        item.status = 'paid';
        changed += 1;
      }
    }
    return changed;
  }

  updatePendingByRecurringRule = () => 0;

  deletePendingByRecurringRule(recurringRuleId: number): number {
    let removed = 0;
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      if (this.items[i].recurringRuleId === recurringRuleId && this.items[i].status === 'pending') {
        this.items.splice(i, 1);
        removed += 1;
      }
    }
    return removed;
  }

  delete(id: number): boolean {
    const idx = this.items.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    this.items.splice(idx, 1);
    return true;
  }
}

const fakeCategoryReader: CategoryReader = {
  list: () => [],
  findById: (id): CategoryRecord | null =>
    id === 1
      ? { id: 1, name: 'Alimentação', type: 'expense', color: '#f59e0b', isDefault: true, createdAt: '' }
      : null,
  count: () => 1,
};

const fakeAccountReader: AccountReader = {
  list: () => [],
  findById: (id): AccountRecord | null =>
    id === 1
      ? { id: 1, name: 'Nubank', type: 'checking', color: '#8b5cf6', isArchived: false, createdAt: '' }
      : null,
};

describe('TransactionService', () => {
  it('cria lançamento derivando competenceMonth da data quando omitido', () => {
    const repo = new InMemoryTransactionRepo();
    const service = new TransactionService(repo, fakeCategoryReader, fakeAccountReader);

    const created = service.create({
      description: 'Mercado',
      type: 'expense',
      amountCents: 12550,
      transactionDate: '2026-12-07',
      status: 'paid',
      categoryId: 1,
      accountId: 1,
    });

    assert.equal(created.competenceMonth, '2026-12');
    assert.equal(created.amountCents, 12550);
  });

  it('permite sobrescrever competenceMonth manualmente', () => {
    const repo = new InMemoryTransactionRepo();
    const service = new TransactionService(repo, fakeCategoryReader, fakeAccountReader);

    const created = service.create({
      description: 'Compra antecipada',
      type: 'expense',
      amountCents: 3000,
      transactionDate: '2026-12-28',
      competenceMonth: '2027-01',
      status: 'pending',
    });

    assert.equal(created.competenceMonth, '2027-01');
  });

  it('rejeita categoria inexistente e centavos inválidos', () => {
    const repo = new InMemoryTransactionRepo();
    const service = new TransactionService(repo, fakeCategoryReader, fakeAccountReader);

    assert.throws(
      () =>
        service.create({
          description: 'Inválido',
          type: 'expense',
          amountCents: 1000,
          transactionDate: '2026-12-07',
          status: 'paid',
          categoryId: 999,
        }),
      NotFoundError,
    );

    assert.throws(
      () =>
        service.create({
          description: 'Inválido',
          type: 'expense',
          amountCents: 0,
          transactionDate: '2026-12-07',
          status: 'paid',
        }),
      ValidationError,
    );
  });
});
