import { assertMonthKey } from '../domain/dates.js';
import { NotFoundError, ValidationError } from '../domain/errors.js';
import { assertPositiveCents } from '../domain/money.js';
import type { CreditCardRecord, TransactionRecord } from '../domain/types.js';
import type {
  CreditCardRepository,
  UpdateCreditCardInput,
} from '../repositories/ports/credit-card-repository.js';
import type { TransactionRepository } from '../repositories/ports/transaction-repository.js';

export interface CardInvoiceSummary {
  card: CreditCardRecord;
  month: string;
  totalCents: number;
  paidCents: number;
  pendingCents: number;
  items: TransactionRecord[];
}

function assertDayOfMonth(day: number, label: string): void {
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    throw new ValidationError(`O campo "${label}" deve estar entre 1 e 31.`);
  }
}

export class CreditCardService {
  constructor(
    private readonly cardRepo: CreditCardRepository,
    private readonly transactionRepo: TransactionRepository,
  ) {}

  list(includeArchived = false): CreditCardRecord[] {
    return this.cardRepo.list(includeArchived);
  }

  create(input: {
    name: string;
    closingDay: number;
    dueDay: number;
    limitCents?: number | null;
    color: string;
  }): CreditCardRecord {
    const name = input.name.trim();
    if (!name) {
      throw new ValidationError('O nome do cartão é obrigatório.');
    }
    assertDayOfMonth(input.closingDay, 'dia de fechamento');
    assertDayOfMonth(input.dueDay, 'dia de vencimento');

    const limitCents = input.limitCents ?? null;
    if (limitCents !== null) {
      assertPositiveCents(limitCents, 'limite');
    }

    return this.cardRepo.create({
      name,
      closingDay: input.closingDay,
      dueDay: input.dueDay,
      limitCents,
      color: input.color.trim() || '#8b5cf6',
    });
  }

  update(id: number, input: UpdateCreditCardInput): CreditCardRecord {
    const existing = this.cardRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Cartão não encontrado.');
    }

    const patch: UpdateCreditCardInput = {};
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (!trimmed) {
        throw new ValidationError('O nome do cartão não pode ser vazio.');
      }
      patch.name = trimmed;
    }
    if (input.closingDay !== undefined) {
      assertDayOfMonth(input.closingDay, 'dia de fechamento');
      patch.closingDay = input.closingDay;
    }
    if (input.dueDay !== undefined) {
      assertDayOfMonth(input.dueDay, 'dia de vencimento');
      patch.dueDay = input.dueDay;
    }
    if (input.limitCents !== undefined) {
      if (input.limitCents !== null) {
        assertPositiveCents(input.limitCents, 'limite');
      }
      patch.limitCents = input.limitCents;
    }
    if (input.color !== undefined) patch.color = input.color.trim() || existing.color;
    if (input.isArchived !== undefined) patch.isArchived = input.isArchived;

    const updated = this.cardRepo.update(id, patch);
    if (!updated) {
      throw new NotFoundError('Cartão não encontrado.');
    }
    return updated;
  }

  delete(id: number): void {
    const deleted = this.cardRepo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Cartão não encontrado.');
    }
  }

  getInvoice(cardId: number, month: string): CardInvoiceSummary {
    assertMonthKey(month, 'month');
    const card = this.cardRepo.findById(cardId);
    if (!card) {
      throw new NotFoundError('Cartão não encontrado.');
    }

    const items = this.transactionRepo.listByFilter({ month, creditCardId: cardId });
    let totalCents = 0;
    let paidCents = 0;
    let pendingCents = 0;

    for (const item of items) {
      totalCents += item.amountCents;
      if (item.status === 'paid') {
        paidCents += item.amountCents;
      } else {
        pendingCents += item.amountCents;
      }
    }

    return { card, month, totalCents, paidCents, pendingCents, items };
  }

  payInvoice(cardId: number, month: string): { updatedCount: number } {
    assertMonthKey(month, 'month');
    const card = this.cardRepo.findById(cardId);
    if (!card) {
      throw new NotFoundError('Cartão não encontrado.');
    }
    const updatedCount = this.transactionRepo.markCardInvoicePaid(cardId, month);
    return { updatedCount };
  }
}
