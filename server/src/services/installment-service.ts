import { buildInstallmentSchedule } from '../domain/credit-card.js';
import { NotFoundError, ValidationError } from '../domain/errors.js';
import type { InstallmentGroupRecord, TransactionRecord, TransactionSource } from '../domain/types.js';
import type { AccountReader } from '../repositories/ports/account-repository.js';
import type { CategoryReader } from '../repositories/ports/category-repository.js';
import type { CreditCardReader } from '../repositories/ports/credit-card-repository.js';
import type { InstallmentRepository } from '../repositories/ports/installment-repository.js';

export interface CreateInstallmentPurchaseInput {
  description: string;
  totalAmountCents: number;
  installmentCount: number;
  paidInstallmentsCount?: number;
  purchaseDate: string;
  creditCardId?: number | null;
  accountId?: number | null;
  categoryId?: number | null;
  firstCompetenceMonth?: string;
  source?: TransactionSource;
  notes?: string | null;
}

export class InstallmentService {
  constructor(
    private readonly repo: InstallmentRepository,
    private readonly cardReader: CreditCardReader,
    private readonly categoryReader: CategoryReader,
    private readonly accountReader?: AccountReader,
  ) {}

  listGroups(): InstallmentGroupRecord[] {
    return this.repo.listGroups();
  }

  createPurchase(input: CreateInstallmentPurchaseInput): {
    group: InstallmentGroupRecord;
    transactions: TransactionRecord[];
  } {
    const description = input.description.trim();
    if (!description) {
      throw new ValidationError('A descrição da compra parcelada é obrigatória.');
    }

    const creditCardId = input.creditCardId ?? null;
    let closingDay: number | null = null;
    if (creditCardId !== null) {
      const card = this.cardReader.findById(creditCardId);
      if (!card) {
        throw new NotFoundError('Cartão informado não encontrado.');
      }
      closingDay = card.closingDay;
    }

    const categoryId = input.categoryId ?? null;
    if (categoryId !== null && !this.categoryReader.findById(categoryId)) {
      throw new NotFoundError('Categoria informada não encontrada.');
    }

    const accountId = input.accountId ?? null;
    if (accountId !== null && this.accountReader && !this.accountReader.findById(accountId)) {
      throw new NotFoundError('Conta informada não encontrada.');
    }

    const schedule = buildInstallmentSchedule({
      totalAmountCents: input.totalAmountCents,
      installmentCount: input.installmentCount,
      paidInstallmentsCount: input.paidInstallmentsCount,
      purchaseDate: input.purchaseDate,
      closingDay,
      firstCompetenceMonth: input.firstCompetenceMonth,
    });

    const transactionDrafts = schedule.installments.map((item) => ({
      description,
      type: 'expense' as const,
      amountCents: item.amountCents,
      transactionDate: input.purchaseDate,
      competenceMonth: item.competenceMonth,
      status: item.status,
      categoryId,
      accountId,
      creditCardId,
      installmentNumber: item.installmentNumber,
      source: input.source ?? 'manual',
      notes: input.notes?.trim() || null,
    }));

    return this.repo.createGroupWithTransactions(
      {
        description,
        totalAmountCents: input.totalAmountCents,
        installmentCount: input.installmentCount,
        creditCardId,
        categoryId,
        purchaseDate: input.purchaseDate,
        firstCompetenceMonth: schedule.firstCompetenceMonth,
      },
      transactionDrafts,
    );
  }

  deleteGroup(id: number): void {
    const deleted = this.repo.deleteGroup(id);
    if (!deleted) {
      throw new NotFoundError('Parcelamento não encontrado.');
    }
  }
}
