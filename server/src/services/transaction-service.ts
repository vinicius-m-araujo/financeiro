import { calculateInvoiceMonth } from '../domain/credit-card.js';
import { assertDateKey, assertMonthKey, monthKeyFromDate } from '../domain/dates.js';
import { NotFoundError, ValidationError } from '../domain/errors.js';
import { assertPositiveCents } from '../domain/money.js';
import type {
  TransactionRecord,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from '../domain/types.js';
import type { AccountReader } from '../repositories/ports/account-repository.js';
import type { CategoryReader } from '../repositories/ports/category-repository.js';
import type { CreditCardReader } from '../repositories/ports/credit-card-repository.js';
import type {
  MonthRecurrenceEnsurer,
  RecurrenceRuleUpdater,
  RecurrenceSkipRecorder,
  UpdateRecurrenceInput,
} from '../repositories/ports/recurrence-repository.js';
import type {
  TransactionFilter,
  TransactionRepository,
  UpdateTransactionInput,
} from '../repositories/ports/transaction-repository.js';

export interface CreateManualTransactionInput {
  description: string;
  type: TransactionType;
  amountCents: number;
  transactionDate: string;
  competenceMonth?: string;
  status: TransactionStatus;
  categoryId?: number | null;
  accountId?: number | null;
  creditCardId?: number | null;
  source?: TransactionSource;
  notes?: string | null;
}

export class TransactionService {
  constructor(
    private readonly repo: TransactionRepository,
    private readonly categoryReader: CategoryReader,
    private readonly accountReader: AccountReader,
    private readonly cardReader?: CreditCardReader,
    private readonly monthEnsurer?: MonthRecurrenceEnsurer,
    private readonly skipRecorder?: RecurrenceSkipRecorder,
    private readonly ruleUpdater?: RecurrenceRuleUpdater,
  ) {}

  list(filter: TransactionFilter): TransactionRecord[] {
    assertMonthKey(filter.month, 'month');
    this.monthEnsurer?.ensureMonthMaterialized(filter.month);
    return this.repo.listByFilter(filter);
  }

  create(input: CreateManualTransactionInput): TransactionRecord {
    const description = input.description.trim();
    if (!description) {
      throw new ValidationError('A descrição do lançamento é obrigatória.');
    }

    assertPositiveCents(input.amountCents, 'amountCents');
    assertDateKey(input.transactionDate, 'transactionDate');

    const categoryId = input.categoryId ?? null;
    if (categoryId !== null && !this.categoryReader.findById(categoryId)) {
      throw new NotFoundError('Categoria informada não encontrada.');
    }

    const accountId = input.accountId ?? null;
    if (accountId !== null && !this.accountReader.findById(accountId)) {
      throw new NotFoundError('Conta informada não encontrada.');
    }

    const creditCardId = input.creditCardId ?? null;
    let cardClosingDay: number | null = null;
    if (creditCardId !== null && this.cardReader) {
      const card = this.cardReader.findById(creditCardId);
      if (!card) {
        throw new NotFoundError('Cartão informado não encontrado.');
      }
      cardClosingDay = card.closingDay;
    }

    const competenceMonth = input.competenceMonth
      ? assertMonthKey(input.competenceMonth, 'competenceMonth')
      : cardClosingDay !== null
        ? calculateInvoiceMonth(input.transactionDate, cardClosingDay)
        : monthKeyFromDate(input.transactionDate);

    return this.repo.create({
      description,
      type: input.type,
      amountCents: input.amountCents,
      transactionDate: input.transactionDate,
      competenceMonth,
      status: input.status,
      categoryId,
      accountId,
      creditCardId,
      source: input.source ?? 'manual',
      notes: input.notes?.trim() || null,
    });
  }

  update(id: number, input: UpdateTransactionInput & { applyToFuture?: boolean }): TransactionRecord {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('Lançamento não encontrado.');
    }

    const patch: UpdateTransactionInput = {};
    if (input.description !== undefined) {
      const trimmed = input.description.trim();
      if (!trimmed) {
        throw new ValidationError('A descrição não pode ser vazia.');
      }
      patch.description = trimmed;
    }
    if (input.type !== undefined) patch.type = input.type;
    if (input.amountCents !== undefined) {
      patch.amountCents = assertPositiveCents(input.amountCents, 'amountCents');
    }
    if (input.transactionDate !== undefined) {
      patch.transactionDate = assertDateKey(input.transactionDate, 'transactionDate');
    }
    if (input.competenceMonth !== undefined) {
      patch.competenceMonth = assertMonthKey(input.competenceMonth, 'competenceMonth');
    }
    if (input.status !== undefined) patch.status = input.status;

    if (input.categoryId !== undefined) {
      if (input.categoryId !== null && !this.categoryReader.findById(input.categoryId)) {
        throw new NotFoundError('Categoria informada não encontrada.');
      }
      patch.categoryId = input.categoryId;
    }
    if (input.accountId !== undefined) {
      if (input.accountId !== null && !this.accountReader.findById(input.accountId)) {
        throw new NotFoundError('Conta informada não encontrada.');
      }
      patch.accountId = input.accountId;
    }
    if (input.creditCardId !== undefined) {
      if (input.creditCardId !== null && this.cardReader && !this.cardReader.findById(input.creditCardId)) {
        throw new NotFoundError('Cartão informado não encontrado.');
      }
      patch.creditCardId = input.creditCardId;
    }
    if (input.notes !== undefined) patch.notes = input.notes?.trim() || null;

    const updated = this.repo.update(id, patch);
    if (!updated) {
      throw new NotFoundError('Lançamento não encontrado.');
    }

    const shouldPropagate =
      existing.recurringRuleId !== null && (input.applyToFuture ?? true);
    if (shouldPropagate && existing.recurringRuleId !== null) {
      const rulePatch: UpdateRecurrenceInput = {};
      if (patch.description !== undefined) rulePatch.description = patch.description;
      if (patch.type !== undefined) rulePatch.type = patch.type;
      if (patch.amountCents !== undefined) rulePatch.amountCents = patch.amountCents;
      if (patch.categoryId !== undefined) rulePatch.categoryId = patch.categoryId;
      if (patch.accountId !== undefined) rulePatch.accountId = patch.accountId;
      if (patch.creditCardId !== undefined) rulePatch.creditCardId = patch.creditCardId;
      if (patch.transactionDate !== undefined) {
        rulePatch.dayOfMonth = Number(patch.transactionDate.slice(8, 10)) || 1;
      }

      if (Object.keys(rulePatch).length > 0) {
        this.ruleUpdater?.update(existing.recurringRuleId, rulePatch);
        this.repo.updatePendingByRecurringRule(
          existing.recurringRuleId,
          existing.competenceMonth,
          rulePatch,
        );
      }
    }

    return updated;
  }

  updateStatus(id: number, status: TransactionStatus): TransactionRecord {
    const updated = this.repo.updateStatus(id, status);
    if (!updated) {
      throw new NotFoundError('Lançamento não encontrado.');
    }
    return updated;
  }

  delete(id: number): void {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('Lançamento não encontrado.');
    }
    if (existing.recurringRuleId !== null) {
      this.skipRecorder?.markSkipped(existing.recurringRuleId, existing.competenceMonth);
    }
    this.repo.delete(id);
  }
}
