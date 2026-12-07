import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildInstallmentSchedule, calculateInvoiceMonth } from '../../src/domain/credit-card.js';
import { ValidationError } from '../../src/domain/errors.js';

describe('credit card domain logic', () => {
  it('aloca compra antes do dia de fechamento na fatura atual e no/após na próxima', () => {
    assert.equal(calculateInvoiceMonth('2026-12-09', 10), '2026-12');
    assert.equal(calculateInvoiceMonth('2026-12-10', 10), '2027-01');
    assert.equal(calculateInvoiceMonth('2026-12-25', 10), '2027-01');
  });

  it('gera parcelas mensais respeitando fechamento e soma exata em centavos', () => {
    const schedule = buildInstallmentSchedule({
      totalAmountCents: 10000,
      installmentCount: 3,
      purchaseDate: '2026-12-12',
      closingDay: 10,
    });

    assert.equal(schedule.firstCompetenceMonth, '2027-01');
    assert.deepEqual(schedule.installments, [
      { installmentNumber: 1, amountCents: 3334, competenceMonth: '2027-01', status: 'pending' },
      { installmentNumber: 2, amountCents: 3333, competenceMonth: '2027-02', status: 'pending' },
      { installmentNumber: 3, amountCents: 3333, competenceMonth: '2027-03', status: 'pending' },
    ]);
  });

  it('permite sobrescrever manualmente a primeira competência e marcar parcelas já pagas', () => {
    const schedule = buildInstallmentSchedule({
      totalAmountCents: 9000,
      installmentCount: 3,
      paidInstallmentsCount: 2,
      purchaseDate: '2026-12-12',
      closingDay: 10,
      firstCompetenceMonth: '2026-10',
    });

    assert.equal(schedule.firstCompetenceMonth, '2026-10');
    assert.deepEqual(
      schedule.installments.map((i) => ({
        n: i.installmentNumber,
        month: i.competenceMonth,
        status: i.status,
      })),
      [
        { n: 1, month: '2026-10', status: 'paid' },
        { n: 2, month: '2026-11', status: 'paid' },
        { n: 3, month: '2026-12', status: 'pending' },
      ],
    );
  });

  it('rejeita número inválido de parcelas já pagas', () => {
    assert.throws(
      () =>
        buildInstallmentSchedule({
          totalAmountCents: 5000,
          installmentCount: 2,
          paidInstallmentsCount: 3,
          purchaseDate: '2026-12-12',
        }),
      ValidationError,
    );
  });
});
