import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  CategoryRecord,
  CreditCardRecord,
  InstallmentGroupRecord,
  TransactionRecord,
} from '../../src/domain/types.js';
import type { CategoryReader } from '../../src/repositories/ports/category-repository.js';
import type { CreditCardReader } from '../../src/repositories/ports/credit-card-repository.js';
import type {
  CreateInstallmentGroupInput,
  InstallmentRepository,
} from '../../src/repositories/ports/installment-repository.js';
import type { CreateTransactionInput } from '../../src/repositories/ports/transaction-repository.js';
import { InstallmentService } from '../../src/services/installment-service.js';

class InMemoryInstallmentRepo implements InstallmentRepository {
  private groupSeq = 1;
  private txSeq = 1;
  readonly groups: InstallmentGroupRecord[] = [];
  readonly txs: TransactionRecord[] = [];

  listGroups(): InstallmentGroupRecord[] {
    return this.groups;
  }

  findGroupById(id: number): InstallmentGroupRecord | null {
    return this.groups.find((g) => g.id === id) ?? null;
  }

  createGroupWithTransactions(
    groupInput: CreateInstallmentGroupInput,
    installments: Omit<CreateTransactionInput, 'installmentGroupId'>[],
  ): { group: InstallmentGroupRecord; transactions: TransactionRecord[] } {
    const group: InstallmentGroupRecord = {
      id: this.groupSeq++,
      ...groupInput,
      createdAt: '2026-12-07T00:00:00.000Z',
    };
    this.groups.push(group);

    const transactions: TransactionRecord[] = installments.map((item) => {
      const tx: TransactionRecord = {
        id: this.txSeq++,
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
        installmentCount: group.installmentCount,
        recurringRuleId: null,
        source: item.source ?? 'manual',
        notes: item.notes ?? null,
        createdAt: '2026-12-07T00:00:00.000Z',
      };
      this.txs.push(tx);
      return tx;
    });

    return { group, transactions };
  }

  deleteGroup(id: number): boolean {
    const idx = this.groups.findIndex((g) => g.id === id);
    if (idx === -1) return false;
    this.groups.splice(idx, 1);
    return true;
  }
}

const cardReader: CreditCardReader = {
  list: () => [],
  findById: (id): CreditCardRecord | null =>
    id === 1
      ? {
          id: 1,
          name: 'Nubank',
          closingDay: 10,
          dueDay: 17,
          limitCents: 500000,
          color: '#8b5cf6',
          isArchived: false,
          createdAt: '',
        }
      : null,
};

const categoryReader: CategoryReader = {
  list: () => [],
  findById: (id): CategoryRecord | null =>
    id === 1
      ? { id: 1, name: 'Compras', type: 'expense', color: '#f97316', isDefault: true, createdAt: '' }
      : null,
  count: () => 1,
};

describe('InstallmentService', () => {
  it('cria grupo e parcelas calculando primeira fatura pelo fechamento do cartão', () => {
    const repo = new InMemoryInstallmentRepo();
    const service = new InstallmentService(repo, cardReader, categoryReader);

    const result = service.createPurchase({
      description: 'Monitor',
      totalAmountCents: 200000,
      installmentCount: 4,
      purchaseDate: '2026-12-15',
      creditCardId: 1,
      categoryId: 1,
    });

    assert.equal(result.group.firstCompetenceMonth, '2027-01');
    assert.equal(result.transactions.length, 4);
    assert.deepEqual(
      result.transactions.map((t) => t.competenceMonth),
      ['2027-01', '2027-02', '2027-03', '2027-04'],
    );
  });

  it('marca as parcelas iniciais informadas como já pagas', () => {
    const repo = new InMemoryInstallmentRepo();
    const service = new InstallmentService(repo, cardReader, categoryReader);

    const result = service.createPurchase({
      description: 'Notebook',
      totalAmountCents: 300000,
      installmentCount: 5,
      paidInstallmentsCount: 2,
      purchaseDate: '2026-10-05',
      firstCompetenceMonth: '2026-10',
      creditCardId: 1,
    });

    assert.deepEqual(
      result.transactions.map((t) => t.status),
      ['paid', 'paid', 'pending', 'pending', 'pending'],
    );
  });
});
