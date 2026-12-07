import type { Clock } from '../domain/clock.js';
import { assertDateKey, assertMonthKey } from '../domain/dates.js';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js';
import { assertPositiveCents } from '../domain/money.js';
import type { PlanPriority, PlanStatus, PurchasePlanRecord } from '../domain/types.js';
import type { CategoryReader } from '../repositories/ports/category-repository.js';
import type { CreditCardReader } from '../repositories/ports/credit-card-repository.js';
import type {
  PurchasePlanRepository,
  UpdatePurchasePlanInput,
} from '../repositories/ports/purchase-plan-repository.js';
import type { TransactionWriter } from '../repositories/ports/transaction-repository.js';
import type { InstallmentService } from './installment-service.js';

export interface SavePurchasePlanInput {
  name: string;
  estimatedAmountCents: number;
  installmentCount: number;
  creditCardId?: number | null;
  categoryId?: number | null;
  plannedStartMonth: string;
  priority: PlanPriority;
  isSimulated?: boolean;
  notes?: string | null;
}

export class PurchasePlanService {
  constructor(
    private readonly repo: PurchasePlanRepository,
    private readonly categoryReader: CategoryReader,
    private readonly cardReader: CreditCardReader,
    private readonly transactionWriter: TransactionWriter,
    private readonly installmentService: InstallmentService,
    private readonly clock: Clock,
  ) {}

  list(): PurchasePlanRecord[] {
    return this.repo.list();
  }

  create(input: SavePurchasePlanInput): PurchasePlanRecord {
    const name = input.name.trim();
    if (!name) {
      throw new ValidationError('O nome do plano de compra é obrigatório.');
    }

    assertPositiveCents(input.estimatedAmountCents, 'estimatedAmountCents');
    if (!Number.isInteger(input.installmentCount) || input.installmentCount < 1 || input.installmentCount > 120) {
      throw new ValidationError('O número de parcelas deve estar entre 1 e 120.');
    }

    const plannedStartMonth = assertMonthKey(input.plannedStartMonth, 'plannedStartMonth');

    const creditCardId = input.creditCardId ?? null;
    if (creditCardId !== null && !this.cardReader.findById(creditCardId)) {
      throw new NotFoundError('Cartão informado não encontrado.');
    }

    const categoryId = input.categoryId ?? null;
    if (categoryId !== null && !this.categoryReader.findById(categoryId)) {
      throw new NotFoundError('Categoria informada não encontrada.');
    }

    return this.repo.create({
      name,
      estimatedAmountCents: input.estimatedAmountCents,
      installmentCount: input.installmentCount,
      creditCardId,
      categoryId,
      plannedStartMonth,
      priority: input.priority,
      isSimulated: input.isSimulated ?? true,
      notes: input.notes?.trim() || null,
    });
  }

  update(id: number, input: UpdatePurchasePlanInput): PurchasePlanRecord {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('Plano de compra não encontrado.');
    }

    const patch: UpdatePurchasePlanInput = { ...input };
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (!trimmed) throw new ValidationError('O nome do plano não pode ser vazio.');
      patch.name = trimmed;
    }
    if (input.estimatedAmountCents !== undefined) {
      patch.estimatedAmountCents = assertPositiveCents(input.estimatedAmountCents, 'estimatedAmountCents');
    }
    if (input.plannedStartMonth !== undefined) {
      patch.plannedStartMonth = assertMonthKey(input.plannedStartMonth, 'plannedStartMonth');
    }
    if (input.status !== undefined && input.status !== 'planned') {
      patch.isSimulated = false;
    }

    const updated = this.repo.update(id, patch);
    if (!updated) {
      throw new NotFoundError('Plano de compra não encontrado.');
    }
    return updated;
  }

  convertToRealPurchase(id: number, purchaseDateParam?: string): PurchasePlanRecord {
    const plan = this.repo.findById(id);
    if (!plan) {
      throw new NotFoundError('Plano de compra não encontrado.');
    }
    if (plan.status !== 'planned') {
      throw new ConflictError('Este plano já foi efetivado ou descartado.');
    }

    const purchaseDate = purchaseDateParam
      ? assertDateKey(purchaseDateParam, 'purchaseDate')
      : this.clock.todayDateKey();

    if (plan.installmentCount > 1) {
      this.installmentService.createPurchase({
        description: plan.name,
        totalAmountCents: plan.estimatedAmountCents,
        installmentCount: plan.installmentCount,
        purchaseDate,
        creditCardId: plan.creditCardId,
        categoryId: plan.categoryId,
        firstCompetenceMonth: plan.plannedStartMonth,
        source: 'plan',
        notes: plan.notes,
      });
    } else {
      this.transactionWriter.create({
        description: plan.name,
        type: 'expense',
        amountCents: plan.estimatedAmountCents,
        transactionDate: purchaseDate,
        competenceMonth: plan.plannedStartMonth,
        status: 'pending',
        categoryId: plan.categoryId,
        accountId: null,
        creditCardId: plan.creditCardId,
        source: 'plan',
        notes: plan.notes,
      });
    }

    const updated = this.repo.update(id, {
      status: 'converted' as PlanStatus,
      isSimulated: false,
    });
    if (!updated) {
      throw new NotFoundError('Plano de compra não encontrado.');
    }
    return updated;
  }

  delete(id: number): void {
    const deleted = this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Plano de compra não encontrado.');
    }
  }
}
