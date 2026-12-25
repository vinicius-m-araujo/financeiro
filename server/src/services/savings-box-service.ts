import type { Clock } from '../domain/clock.js';
import { addMonths, assertDateKey, assertMonthKey } from '../domain/dates.js';
import { NotFoundError, ValidationError } from '../domain/errors.js';
import { assertPositiveCents } from '../domain/money.js';
import {
  calculateSavingsBoxSummary,
  type SavingsBoxSummary,
} from '../domain/savings-box.js';
import type { SavingsBoxMovementRecord, SavingsMovementType } from '../domain/types.js';
import type {
  SavingsBoxRepository,
  UpdateSavingsBoxInput,
} from '../repositories/ports/savings-box-repository.js';
import type { RecurrenceService } from './recurrence-service.js';
import type { TransactionService } from './transaction-service.js';

export interface CreateSavingsBoxRequest {
  name: string;
  targetAmountCents: number;
  initialAmountCents?: number;
  targetMonth?: string | null;
  monthlyContributionCents?: number | null;
  createRecurringExpense?: boolean;
  color?: string;
  notes?: string | null;
}

export interface RecordMovementRequest {
  type: SavingsMovementType;
  amountCents: number;
  movementDate?: string;
  notes?: string | null;
  createTransaction?: boolean;
}

export class SavingsBoxService {
  constructor(
    private readonly repo: SavingsBoxRepository,
    private readonly clock: Clock,
    private readonly transactionService?: TransactionService,
    private readonly recurrenceService?: RecurrenceService,
  ) {}

  list(includeArchived = false): {
    items: SavingsBoxSummary[];
    totalSavedCents: number;
    totalTargetCents: number;
  } {
    const currentMonth = this.clock.currentMonthKey();
    const boxes = this.repo.list(includeArchived);
    const items = boxes.map((box) => calculateSavingsBoxSummary(box, currentMonth));
    const totalSavedCents = items.reduce((sum, b) => sum + b.currentAmountCents, 0);
    const totalTargetCents = items.reduce((sum, b) => sum + b.targetAmountCents, 0);
    return { items, totalSavedCents, totalTargetCents };
  }

  listMovements(boxId: number): SavingsBoxMovementRecord[] {
    if (!this.repo.findById(boxId)) {
      throw new NotFoundError('Caixinha não encontrada.');
    }
    return this.repo.listMovements(boxId);
  }

  create(input: CreateSavingsBoxRequest): SavingsBoxSummary {
    const name = input.name.trim();
    if (!name) {
      throw new ValidationError('O nome da caixinha é obrigatório.');
    }

    assertPositiveCents(input.targetAmountCents, 'targetAmountCents');
    const initialCents = input.initialAmountCents ?? 0;
    if (!Number.isInteger(initialCents) || initialCents < 0) {
      throw new ValidationError('O valor inicial não pode ser negativo.');
    }

    const currentMonth = this.clock.currentMonthKey();
    const monthlyContributionCents = input.monthlyContributionCents ?? null;
    if (monthlyContributionCents !== null) {
      assertPositiveCents(monthlyContributionCents, 'monthlyContributionCents');
    }

    let targetMonth = input.targetMonth
      ? assertMonthKey(input.targetMonth, 'targetMonth')
      : null;

    const remainingCents = Math.max(0, input.targetAmountCents - initialCents);
    if (!targetMonth && monthlyContributionCents !== null && remainingCents > 0) {
      const monthsNeeded = Math.ceil(remainingCents / monthlyContributionCents);
      targetMonth = addMonths(currentMonth, Math.max(0, monthsNeeded - 1));
    }

    const created = this.repo.create(
      {
        name,
        targetAmountCents: input.targetAmountCents,
        currentAmountCents: initialCents,
        targetMonth,
        color: input.color?.trim() || '#15803d',
        notes: input.notes?.trim() || null,
      },
      initialCents > 0
        ? {
            type: 'deposit',
            amountCents: initialCents,
            movementDate: this.clock.todayDateKey(),
            notes: 'Saldo inicial da caixinha',
          }
        : undefined,
    );

    if (
      input.createRecurringExpense &&
      monthlyContributionCents !== null &&
      this.recurrenceService
    ) {
      const dayOfMonth = Number(this.clock.todayDateKey().slice(8, 10)) || 1;
      this.recurrenceService.create({
        description: `Aporte meta: ${name}`,
        type: 'expense',
        amountCents: monthlyContributionCents,
        frequency: 'monthly',
        dayOfMonth,
        startMonth: currentMonth,
        endMonth: targetMonth,
        initialStatus: 'pending',
      });
    }

    return calculateSavingsBoxSummary(created, currentMonth);
  }

  update(id: number, input: UpdateSavingsBoxInput): SavingsBoxSummary {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('Caixinha não encontrada.');
    }

    const patch: UpdateSavingsBoxInput = {};
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (!trimmed) throw new ValidationError('O nome da caixinha não pode ser vazio.');
      patch.name = trimmed;
    }
    if (input.targetAmountCents !== undefined) {
      patch.targetAmountCents = assertPositiveCents(input.targetAmountCents, 'targetAmountCents');
    }
    if (input.targetMonth !== undefined) {
      patch.targetMonth = input.targetMonth
        ? assertMonthKey(input.targetMonth, 'targetMonth')
        : null;
    }
    if (input.color !== undefined) patch.color = input.color.trim() || existing.color;
    if (input.notes !== undefined) patch.notes = input.notes?.trim() || null;
    if (input.isArchived !== undefined) patch.isArchived = input.isArchived;

    const updated = this.repo.update(id, patch);
    if (!updated) {
      throw new NotFoundError('Caixinha não encontrada.');
    }
    return calculateSavingsBoxSummary(updated, this.clock.currentMonthKey());
  }

  recordMovement(
    boxId: number,
    input: RecordMovementRequest,
  ): { box: SavingsBoxSummary; movement: SavingsBoxMovementRecord } {
    const existing = this.repo.findById(boxId);
    if (!existing) {
      throw new NotFoundError('Caixinha não encontrada.');
    }

    assertPositiveCents(input.amountCents, 'amountCents');
    const movementDate = input.movementDate
      ? assertDateKey(input.movementDate, 'movementDate')
      : this.clock.todayDateKey();

    let nextBalanceCents: number;
    if (input.type === 'deposit') {
      nextBalanceCents = existing.currentAmountCents + input.amountCents;
    } else {
      if (existing.currentAmountCents < input.amountCents) {
        throw new ValidationError('Saldo insuficiente na caixinha para este resgate.');
      }
      nextBalanceCents = existing.currentAmountCents - input.amountCents;
    }

    const result = this.repo.recordMovementAtomic(
      boxId,
      {
        type: input.type,
        amountCents: input.amountCents,
        movementDate,
        notes: input.notes?.trim() || null,
      },
      nextBalanceCents,
    );

    if (input.createTransaction && this.transactionService) {
      const isDeposit = input.type === 'deposit';
      this.transactionService.create({
        description: isDeposit
          ? `Aporte caixinha: ${existing.name}`
          : `Resgate caixinha: ${existing.name}`,
        type: isDeposit ? 'expense' : 'income',
        amountCents: input.amountCents,
        transactionDate: movementDate,
        status: 'paid',
        notes: input.notes?.trim() || null,
      });
    }

    return {
      box: calculateSavingsBoxSummary(result.box, this.clock.currentMonthKey()),
      movement: result.movement,
    };
  }

  delete(id: number): void {
    const deleted = this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Caixinha não encontrada.');
    }
  }
}
