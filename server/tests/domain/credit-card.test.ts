import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildInstallmentSchedule, calculateInvoiceMonth } from '../../src/domain/credit-card.js';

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
      { installmentNumber: 1, amountCents: 3334, competenceMonth: '2027-01' },
      { installmentNumber: 2, amountCents: 3333, competenceMonth: '2027-02' },
      { installmentNumber: 3, amountCents: 3333, competenceMonth: '2027-03' },
    ]);
  });

  it('permite sobrescrever manualmente a primeira competência', () => {
    const schedule = buildInstallmentSchedule({
      totalAmountCents: 6000,
      installmentCount: 2,
      purchaseDate: '2026-12-12',
      closingDay: 10,
      firstCompetenceMonth: '2026-12',
    });

    assert.equal(schedule.firstCompetenceMonth, '2026-12');
    assert.equal(schedule.installments[1].competenceMonth, '2027-01');
  });
});
