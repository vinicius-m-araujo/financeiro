import { assertMonthKey, buildDateInMonth, compareMonths } from '../domain/dates.js';
import { NotFoundError, ValidationError } from '../domain/errors.js';
import { assertPositiveCents } from '../domain/money.js';
import { doesRuleApplyToMonth } from '../domain/recurrence.js';
import type {
  RecurrenceFrequency,
  RecurringRuleRecord,
  TransactionRecord,
  TransactionType,
} from '../domain/types.js';
import type { AccountReader } from '../repositories/ports/account-repository.js';
import type { CategoryReader } from '../repositories/ports/category-repository.js';
import type { CreditCardReader } from '../repositories/ports/credit-card-repository.js';
import type {
  RecurrenceRepository,
  UpdateRecurrenceInput,
} from '../repositories/ports/recurrence-repository.js';
import type { TransactionRepository } from '../repositories/ports/transaction-repository.js';

export interface SaveRecurrenceRuleInput {
  description: string;
  type: TransactionType;
  amountCents: number;
  frequency: RecurrenceFrequency;
  dayOfMonth: number;
  categoryId?: number | null;
  accountId?: number | null;
  creditCardId?: number | null;
  startMonth: string;
  endMonth?: string | null;
}

export class RecurrenceService {
  constructor(
    private readonly repo: RecurrenceRepository,
    private readonly transactionRepo: TransactionRepository,
    private readonly categoryReader: CategoryReader,
    private readonly accountReader: AccountReader,
    private readonly cardReader: CreditCardReader,
  ) {}

  list(): RecurringRuleRecord[] {
    return this.repo.list();
  }

  create(input: SaveRecurrenceRuleInput): RecurringRuleRecord {
    const description = input.description.trim();
    if (!description) {
      throw new ValidationError('A descrição da recorrência é obrigatória.');
    }

    assertPositiveCents(input.amountCents, 'amountCents');
    if (!Number.isInteger(input.dayOfMonth) || input.dayOfMonth < 1 || input.dayOfMonth > 31) {
      throw new ValidationError('O dia do mês deve estar entre 1 e 31.');
    }

    const startMonth = assertMonthKey(input.startMonth, 'startMonth');
    const endMonth = input.endMonth ? assertMonthKey(input.endMonth, 'endMonth') : null;
    if (endMonth && compareMonths(endMonth, startMonth) < 0) {
      throw new ValidationError('O mês final não pode ser anterior ao mês inicial.');
    }

    const categoryId = input.categoryId ?? null;
    if (categoryId !== null && !this.categoryReader.findById(categoryId)) {
      throw new NotFoundError('Categoria informada não encontrada.');
    }
    const accountId = input.accountId ?? null;
    if (accountId !== null && !this.accountReader.findById(accountId)) {
      throw new NotFoundError('Conta informada não encontrada.');
    }
    const creditCardId = input.creditCardId ?? null;
    if (creditCardId !== null && !this.cardReader.findById(creditCardId)) {
      throw new NotFoundError('Cartão informado não encontrado.');
    }

    return this.repo.create({
      description,
      type: input.type,
      amountCents: input.amountCents,
      frequency: input.frequency,
      dayOfMonth: input.dayOfMonth,
      categoryId,
      accountId,
      creditCardId,
      startMonth,
      endMonth,
    });
  }

  update(id: number, input: UpdateRecurrenceInput): RecurringRuleRecord {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('Regra recorrente não encontrada.');
    }

    const patch: UpdateRecurrenceInput = { ...input };
    if (input.description !== undefined) {
      const trimmed = input.description.trim();
      if (!trimmed) throw new ValidationError('A descrição não pode ser vazia.');
      patch.description = trimmed;
    }
    if (input.amountCents !== undefined) {
      patch.amountCents = assertPositiveCents(input.amountCents, 'amountCents');
    }
    if (input.startMonth !== undefined) {
      patch.startMonth = assertMonthKey(input.startMonth, 'startMonth');
    }
    if (input.endMonth !== undefined && input.endMonth !== null) {
      patch.endMonth = assertMonthKey(input.endMonth, 'endMonth');
    }

    const updated = this.repo.update(id, patch);
    if (!updated) {
      throw new NotFoundError('Regra recorrente não encontrada.');
    }
    return updated;
  }

  delete(id: number): void {
    const deleted = this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Regra recorrente não encontrada.');
    }
  }

  materializeForMonth(month: string): { created: TransactionRecord[] } {
    assertMonthKey(month, 'month');
    const rules = this.repo.list();
    const toCreate = [];

    for (const rule of rules) {
      if (!doesRuleApplyToMonth(rule, month)) continue;
      const alreadyExists = this.transactionRepo.findByRecurringRuleAndMonth(rule.id, month);
      if (alreadyExists) continue;

      toCreate.push({
        description: rule.description,
        type: rule.type,
        amountCents: rule.amountCents,
        transactionDate: buildDateInMonth(month, rule.dayOfMonth),
        competenceMonth: month,
        status: 'pending' as const,
        categoryId: rule.categoryId,
        accountId: rule.accountId,
        creditCardId: rule.creditCardId,
        recurringRuleId: rule.id,
        source: 'recurring' as const,
        notes: 'Gerado automaticamente por recorrência',
      });
    }

    const created = this.transactionRepo.createMany(toCreate);
    return { created };
  }
}
