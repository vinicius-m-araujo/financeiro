import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Clock } from '../../src/domain/clock.js';
import { ConflictError } from '../../src/domain/errors.js';
import type {
  InstallmentGroupRecord,
  PurchasePlanRecord,
  TransactionRecord,
  TransactionStatus,
} from '../../src/domain/types.js';
import type { CategoryReader } from '../../src/repositories/ports/category-repository.js';
import type { CreditCardReader } from '../../src/repositories/ports/credit-card-repository.js';
import type {
  CreateInstallmentGroupInput,
  InstallmentRepository,
} from '../../src/repositories/ports/installment-repository.js';
import type {
  CreatePurchasePlanInput,
  PurchasePlanRepository,
  UpdatePurchasePlanInput,
} from '../../src/repositories/ports/purchase-plan-repository.js';
import type {
  CreateTransactionInput,
  TransactionWriter,
  UpdateTransactionInput,
} from '../../src/repositories/ports/transaction-repository.js';
import { InstallmentService } from '../../src/services/installment-service.js';
import { PurchasePlanService } from '../../src/services/purchase-plan-service.js';

class FakePlanRepo implements PurchasePlanRepository {
  private seq = 1;
  readonly items: PurchasePlanRecord[] = [];
  list = () => this.items;
  findById = (id: number) => this.items.find((i) => i.id === id) ?? null;
  create(input: CreatePurchasePlanInput): PurchasePlanRecord {
    const p: PurchasePlanRecord = { id: this.seq++, ...input, status: 'planned', createdAt: '' };
    this.items.push(p);
    return p;
  }
  update(id: number, input: UpdatePurchasePlanInput): PurchasePlanRecord | null {
    const idx = this.items.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    this.items[idx] = { ...this.items[idx], ...input };
    return this.items[idx];
  }
  delete = (id: number) => {
    const idx = this.items.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    this.items.splice(idx, 1);
    return true;
  };
}

class FakeInstallmentRepo implements InstallmentRepository {
  readonly groups: InstallmentGroupRecord[] = [];
  readonly txs: TransactionRecord[] = [];
  listGroups = () => this.groups;
  findGroupById = (id: number) => this.groups.find((g) => g.id === id) ?? null;
  createGroupWithTransactions(
    groupInput: CreateInstallmentGroupInput,
    installments: Omit<CreateTransactionInput, 'installmentGroupId'>[],
  ) {
    const group: InstallmentGroupRecord = { id: 1, ...groupInput, createdAt: '' };
    this.groups.push(group);
    const transactions: TransactionRecord[] = installments.map((item, i) => ({
      id: i + 1,
      ...item,
      installmentGroupId: 1,
      installmentNumber: item.installmentNumber ?? null,
      installmentCount: group.installmentCount,
      recurringRuleId: null,
      source: item.source ?? 'plan',
      notes: item.notes ?? null,
      createdAt: '',
    }));
    this.txs.push(...transactions);
    return { group, transactions };
  }
  deleteGroup = () => false;
}

const fakeClock: Clock = {
  todayDateKey: () => '2026-12-07',
  currentMonthKey: () => '2026-12',
  nowIso: () => '2026-12-07T00:00:00.000Z',
};

describe('PurchasePlanService', () => {
  it('converte plano parcelado em compra real e impede reconversão', () => {
    const planRepo = new FakePlanRepo();
    const instRepo = new FakeInstallmentRepo();
    const catReader: CategoryReader = { list: () => [], findById: () => null, count: () => 0 };
    const cardReader: CreditCardReader = { list: () => [], findById: () => null };
    const txWriter: TransactionWriter = {
      create: (input): TransactionRecord => ({
        id: 1,
        ...input,
        installmentGroupId: null,
        installmentNumber: null,
        installmentCount: null,
        recurringRuleId: null,
        source: 'plan',
        notes: null,
        createdAt: '',
      }),
      createMany: () => [],
      update: (_id: number, _u: UpdateTransactionInput) => null,
      updateStatus: (_id: number, _s: TransactionStatus) => null,
      markCardInvoicePaid: () => 0,
      updatePendingByRecurringRule: () => 0,
      deletePendingByRecurringRule: () => 0,
      delete: () => false,
    };

    const instService = new InstallmentService(instRepo, cardReader, catReader);
    const service = new PurchasePlanService(
      planRepo,
      catReader,
      cardReader,
      txWriter,
      instService,
      fakeClock,
    );

    const plan = service.create({
      name: 'Notebook Novo',
      estimatedAmountCents: 600000,
      installmentCount: 6,
      plannedStartMonth: '2027-01',
      priority: 'high',
      isSimulated: true,
    });

    const converted = service.convertToRealPurchase(plan.id);
    assert.equal(converted.status, 'converted');
    assert.equal(converted.isSimulated, false);
    assert.equal(instRepo.txs.length, 6);
    assert.equal(instRepo.txs[0].competenceMonth, '2027-01');

    assert.throws(() => service.convertToRealPurchase(plan.id), ConflictError);
  });
});
