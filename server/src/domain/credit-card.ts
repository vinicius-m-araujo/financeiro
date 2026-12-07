import { addMonths, assertDateKey, assertMonthKey, monthKeyFromDate } from './dates.js';
import { ValidationError } from './errors.js';
import { splitInstallmentsCents } from './money.js';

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
}

export function buildInstallmentSchedule(params: {
  totalAmountCents: number;
  installmentCount: number;
  purchaseDate: string;
  closingDay?: number | null;
  firstCompetenceMonth?: string;
}): { firstCompetenceMonth: string; installments: InstallmentDraft[] } {
  assertDateKey(params.purchaseDate, 'purchaseDate');
  const amounts = splitInstallmentsCents(params.totalAmountCents, params.installmentCount);

  const firstCompetenceMonth = params.firstCompetenceMonth
    ? assertMonthKey(params.firstCompetenceMonth, 'firstCompetenceMonth')
    : params.closingDay != null
      ? calculateInvoiceMonth(params.purchaseDate, params.closingDay)
      : monthKeyFromDate(params.purchaseDate);

  const installments = amounts.map((amountCents, index) => ({
    installmentNumber: index + 1,
    amountCents,
    competenceMonth: addMonths(firstCompetenceMonth, index),
  }));

  return { firstCompetenceMonth, installments };
}
