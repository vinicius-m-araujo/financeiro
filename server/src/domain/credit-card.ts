import { addMonths, assertDateKey, assertMonthKey, monthKeyFromDate } from './dates.js';
import { ValidationError } from './errors.js';
import { splitInstallmentsCents } from './money.js';
import type { TransactionStatus } from './types.js';

/**
 * Determina o mês de competência da fatura de acordo com o dia de fechamento.
 * Compras realizadas antes do `closingDay` entram na fatura do mês corrente;
 * no dia de fechamento ou após entram na fatura do mês seguinte.
 */
export function calculateInvoiceMonth(purchaseDate: string, closingDay: number): string {
  assertDateKey(purchaseDate, 'purchaseDate');
  if (!Number.isInteger(closingDay) || closingDay < 1 || closingDay > 31) {
    throw new ValidationError('O dia de fechamento do cartão deve estar entre 1 e 31.');
  }

  const purchaseDay = Number(purchaseDate.slice(8, 10));
  const purchaseMonth = monthKeyFromDate(purchaseDate);
  return purchaseDay < closingDay ? purchaseMonth : addMonths(purchaseMonth, 1);
}

export interface InstallmentDraft {
  installmentNumber: number;
  amountCents: number;
  competenceMonth: string;
  status: TransactionStatus;
}

export function buildInstallmentSchedule(params: {
  totalAmountCents: number;
  installmentCount: number;
  paidInstallmentsCount?: number;
  purchaseDate: string;
  closingDay?: number | null;
  firstCompetenceMonth?: string;
}): { firstCompetenceMonth: string; installments: InstallmentDraft[] } {
  assertDateKey(params.purchaseDate, 'purchaseDate');
  const amounts = splitInstallmentsCents(params.totalAmountCents, params.installmentCount);

  const paidCount = params.paidInstallmentsCount ?? 0;
  if (!Number.isInteger(paidCount) || paidCount < 0 || paidCount > params.installmentCount) {
    throw new ValidationError(
      'O número de parcelas já pagas deve estar entre 0 e o total de parcelas.',
    );
  }

  const firstCompetenceMonth = params.firstCompetenceMonth
    ? assertMonthKey(params.firstCompetenceMonth, 'firstCompetenceMonth')
    : params.closingDay != null
      ? calculateInvoiceMonth(params.purchaseDate, params.closingDay)
      : monthKeyFromDate(params.purchaseDate);

  const installments = amounts.map((amountCents, index) => ({
    installmentNumber: index + 1,
    amountCents,
    competenceMonth: addMonths(firstCompetenceMonth, index),
    status: (index < paidCount ? 'paid' : 'pending') as TransactionStatus,
  }));

  return { firstCompetenceMonth, installments };
}
