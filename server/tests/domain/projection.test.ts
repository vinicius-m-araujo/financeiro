import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildProjectionTimeline } from '../../src/domain/projection.js';
import type {
  PurchasePlanRecord,
  RecurringRuleRecord,
  TransactionRecord,
} from '../../src/domain/types.js';

describe('buildProjectionTimeline', () => {
  it('projeta recorrências, parcelas e planos simulados sem duplicar recorrência já materializada', () => {
    const rules: RecurringRuleRecord[] = [
      {
        id: 1,
        description: 'Salário',
        type: 'income',
        amountCents: 500000,
        frequency: 'monthly',
        dayOfMonth: 5,
        categoryId: null,
        accountId: null,
        creditCardId: null,
        startMonth: '2026-12',
        endMonth: null,
        isActive: true,
        createdAt: '',
      },
      {
        id: 2,
        description: 'IPTU Anual',
        type: 'expense',
        amountCents: 120000,
        frequency: 'yearly',
        dayOfMonth: 15,
        categoryId: null,
        accountId: null,
        creditCardId: null,
        startMonth: '2027-01',
        endMonth: null,
        isActive: true,
        createdAt: '',
      },
    ];

    const transactions: TransactionRecord[] = [
      {
        id: 10,
        description: 'Salário',
        type: 'income',
        amountCents: 500000,
        transactionDate: '2026-12-05',
        competenceMonth: '2026-12',
        status: 'paid',
        categoryId: null,
        accountId: null,
        creditCardId: null,
        installmentGroupId: null,
        installmentNumber: null,
        installmentCount: null,
        recurringRuleId: 1,
        source: 'recurring',
        notes: null,
        createdAt: '',
      },
    ];

    const plans: PurchasePlanRecord[] = [
      {
        id: 1,
        name: 'Notebook',
        estimatedAmountCents: 300000,
        installmentCount: 3,
        creditCardId: null,
        categoryId: null,
        plannedStartMonth: '2027-01',
        priority: 'high',
        isSimulated: true,
        status: 'planned',
        notes: null,
        createdAt: '',
      },
      {
        id: 2,
        name: 'TV ignorada',
        estimatedAmountCents: 200000,
        installmentCount: 2,
        creditCardId: null,
        categoryId: null,
        plannedStartMonth: '2027-01',
        priority: 'low',
        isSimulated: false,
        status: 'planned',
        notes: null,
        createdAt: '',
      },
    ];

    const points = buildProjectionTimeline({
      startMonth: '2026-12',
      monthsCount: 3,
      transactions,
      recurringRules: rules,
      purchasePlans: plans,
    });

    // 2026-12: Salário materializado conta 1x (não duplica com regra)
    assert.equal(points[0].totalIncomeCents, 500000);
    assert.equal(points[0].simulatedPlansExpenseCents, 0);

    // 2027-01: Salário (5000) + IPTU anual (1200) + 1ª parcela Notebook (1000)
    assert.equal(points[1].totalIncomeCents, 500000);
    assert.equal(points[1].recurringExpenseCents, 120000);
    assert.equal(points[1].simulatedPlansExpenseCents, 100000);
    assert.equal(points[1].balanceWithoutPlansCents, 380000);
    assert.equal(points[1].balanceWithPlansCents, 280000);

    // 2027-02: Salário (5000) + 2ª parcela Notebook (1000), sem IPTU
    assert.equal(points[2].recurringExpenseCents, 0);
    assert.equal(points[2].simulatedPlansExpenseCents, 100000);
  });
});
