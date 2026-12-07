import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  RecurringRuleRecord,
  TransactionRecord,
  TransactionStatus,
} from '../../src/domain/types.js';
import type { AccountReader } from '../../src/repositories/ports/account-repository.js';
import type { CategoryReader } from '../../src/repositories/ports/category-repository.js';
import type { CreditCardReader } from '../../src/repositories/ports/credit-card-repository.js';
import type {
  CreateRecurrenceInput,
  RecurrenceRepository,
  UpdateRecurrenceInput,
} from '../../src/repositories/ports/recurrence-repository.js';
import type {
  CreateTransactionInput,
  TransactionFilter,
  TransactionRepository,
  UpdateTransactionInput,
} from '../../src/repositories/ports/transaction-repository.js';
import { RecurrenceService } from '../../src/services/recurrence-service.js';
import { TransactionService } from '../../src/services/transaction-service.js';

class FakeRecurrenceRepo implements RecurrenceRepository {
  private seq = 1;
  readonly items: RecurringRuleRecord[] = [];
  readonly skips = new Set<string>();
  list = () => this.items;
  findById = (id: number) => this.items.find((i) => i.id === id) ?? null;
  create(input: CreateRecurrenceInput): RecurringRuleRecord {
    const r: RecurringRuleRecord = { id: this.seq++, ...input, isActive: true, createdAt: '' };
    this.items.push(r);
    return r;
  }
  update(id: number, input: UpdateRecurrenceInput): RecurringRuleRecord | null {
    const idx = this.items.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    this.items[idx] = { ...this.items[idx], ...input };
    return this.items[idx];
  }
  delete(id: number): boolean {
    const idx = this.items.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    this.items.splice(idx, 1);
    return true;
  }
  listSkippedRuleIdsForMonth(month: string): number[] {
    const ids: number[] = [];
    for (const key of this.skips) {
      const [ruleId, skippedMonth] = key.split(':');
      if (skippedMonth === month) ids.push(Number(ruleId));
    }
    return ids;
  }
  markSkipped(ruleId: number, month: string): void {
    this.skips.add(`${ruleId}:${month}`);
  }
}

class FakeTxRepo implements TransactionRepository {
  private seq = 1;
  readonly items: TransactionRecord[] = [];
  listByFilter = (f: TransactionFilter) =>
    this.items.filter((i) => i.competenceMonth === f.month);
  listByMonthRange = () => this.items;
  findById = (id: number) => this.items.find((i) => i.id === id) ?? null;
  findByRecurringRuleAndMonth = (ruleId: number, month: string) =>
    this.items.find((i) => i.recurringRuleId === ruleId && i.competenceMonth === month) ?? null;
  create(input: CreateTransactionInput): TransactionRecord {
    const t: TransactionRecord = {
      id: this.seq++,
      ...input,
      installmentGroupId: null,
      installmentNumber: null,
      installmentCount: null,
      recurringRuleId: input.recurringRuleId ?? null,
      source: input.source ?? 'manual',
      notes: input.notes ?? null,
      createdAt: '',
    };
    this.items.push(t);
    return t;
  }
  createMany = (inputs: CreateTransactionInput[]) => inputs.map((i) => this.create(i));
  update = (_id: number, _input: UpdateTransactionInput) => null;
  updateStatus = (_id: number, _s: TransactionStatus) => null;
  markCardInvoicePaid = () => 0;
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
    const idx = this.items.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    this.items.splice(idx, 1);
    return true;
  }
}

const emptyCatReader: CategoryReader = { list: () => [], findById: () => null, count: () => 0 };
const emptyAccReader: AccountReader = { list: () => [], findById: () => null };
const emptyCardReader: CreditCardReader = { list: () => [], findById: () => null };

describe('RecurrenceService', () => {
  it('materializa o mês inicial na criação e aparece automaticamente no mês seguinte', () => {
    const ruleRepo = new FakeRecurrenceRepo();
    const txRepo = new FakeTxRepo();
    const recService = new RecurrenceService(
      ruleRepo,
      txRepo,
      emptyCatReader,
      emptyAccReader,
      emptyCardReader,
    );
    const txService = new TransactionService(
      txRepo,
      emptyCatReader,
      emptyAccReader,
      emptyCardReader,
      recService,
      ruleRepo,
    );

    recService.create({
      description: 'Aluguel',
      type: 'expense',
      amountCents: 180000,
      frequency: 'monthly',
      dayOfMonth: 5,
      startMonth: '2026-12',
      initialStatus: 'paid',
    });

    const decItems = txService.list({ month: '2026-12' });
    assert.equal(decItems.length, 1);
    assert.equal(decItems[0].status, 'paid');

    // Ao navegar para o próximo mês, o Aluguel já aparece automaticamente como pendente
    const janItems = txService.list({ month: '2027-01' });
    assert.equal(janItems.length, 1);
    assert.equal(janItems[0].description, 'Aluguel');
    assert.equal(janItems[0].status, 'pending');
    assert.equal(janItems[0].transactionDate, '2027-01-05');

    // Excluir apenas a ocorrência de janeiro não impede fevereiro de aparecer
    txService.delete(janItems[0].id);
    assert.equal(txService.list({ month: '2027-01' }).length, 0);
    assert.equal(txService.list({ month: '2027-02' }).length, 1);
  });

  it('materializa recorrências do mês de forma idempotente', () => {
    const ruleRepo = new FakeRecurrenceRepo();
    const txRepo = new FakeTxRepo();
    const service = new RecurrenceService(
      ruleRepo,
      txRepo,
      emptyCatReader,
      emptyAccReader,
      emptyCardReader,
    );

    service.create({
      description: 'Internet',
      type: 'expense',
      amountCents: 12000,
      frequency: 'monthly',
      dayOfMonth: 10,
      startMonth: '2026-12',
    });

    // startMonth já foi materializado na criação; próxima chamada é idempotente
    const second = service.materializeForMonth('2026-12');
    assert.equal(second.created.length, 0);
    assert.equal(txRepo.items.length, 1);
  });
});
