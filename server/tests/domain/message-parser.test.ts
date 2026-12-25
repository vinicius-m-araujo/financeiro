import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ValidationError } from '../../src/domain/errors.js';
import { parseQuickMessage, type MessageParseContext } from '../../src/domain/message-parser.js';

const context: MessageParseContext = {
  todayDateKey: '2026-12-24',
  categories: [
    { id: 1, name: 'Salário', type: 'income' },
    { id: 2, name: 'Alimentação', type: 'expense' },
    { id: 3, name: 'Transporte', type: 'expense' },
    { id: 4, name: 'Saúde', type: 'expense' },
    { id: 5, name: 'Moradia', type: 'expense' },
    { id: 6, name: 'Compras', type: 'expense' },
    { id: 7, name: 'Outros', type: 'both' },
  ],
  accounts: [
    { id: 10, name: 'Carteira', isArchived: false },
    { id: 11, name: 'Conta Corrente', isArchived: false },
  ],
  creditCards: [
    { id: 20, name: 'Nubank', isArchived: false },
    { id: 21, name: 'Inter', isArchived: false },
    { id: 22, name: 'Antigo', isArchived: true },
  ],
};

describe('parseQuickMessage', () => {
  it('interpreta despesa simples com vírgula decimal como pendente e infere categoria', () => {
    const parsed = parseQuickMessage('almoço 35,90', context);
    assert.deepEqual(parsed, {
      description: 'Almoço',
      type: 'expense',
      amountCents: 3590,
      transactionDate: '2026-12-24',
      status: 'pending',
      installmentCount: 1,
      recurrenceFrequency: null,
      categoryId: 2,
      accountId: null,
      creditCardId: null,
    });
  });

  it('interpreta despesa com ponto decimal e identifica cartão de crédito como pendente', () => {
    const parsed = parseQuickMessage('uber 24.50 nubank', context);
    assert.equal(parsed.type, 'expense');
    assert.equal(parsed.amountCents, 2450);
    assert.equal(parsed.categoryId, 3);
    assert.equal(parsed.creditCardId, 20);
    assert.equal(parsed.accountId, null);
    assert.equal(parsed.status, 'pending');
  });

  it('permite forçar status pago mesmo no cartão quando explícito', () => {
    const parsed = parseQuickMessage('uber 24,50 nubank pago', context);
    assert.equal(parsed.creditCardId, 20);
    assert.equal(parsed.status, 'paid');
    assert.equal(parsed.description, 'Uber');
  });

  it('interpreta compra parcelada com cartão', () => {
    const parsed = parseQuickMessage('notebook 3000 10x inter', context);
    assert.equal(parsed.description, 'Notebook');
    assert.equal(parsed.amountCents, 300000);
    assert.equal(parsed.installmentCount, 10);
    assert.equal(parsed.creditCardId, 21);
    assert.equal(parsed.categoryId, 6);
  });

  it('interpreta entrada (receita) com palavra-chave', () => {
    const parsed = parseQuickMessage('recebi salário 5000', context);
    assert.equal(parsed.type, 'income');
    assert.equal(parsed.amountCents, 500000);
    assert.equal(parsed.categoryId, 1);
    assert.equal(parsed.status, 'paid');
  });

  it('interpreta data relativa ontem e formato DD/MM', () => {
    const yesterday = parseQuickMessage('mercado ontem 182,40', context);
    assert.equal(yesterday.transactionDate, '2026-12-23');
    assert.equal(yesterday.amountCents, 18240);

    const shortDate = parseQuickMessage('farmácia 48,90 12/12', context);
    assert.equal(shortDate.transactionDate, '2026-12-12');
    assert.equal(shortDate.categoryId, 4);
  });

  it('interpreta lançamento pendente e valor com separador de milhar', () => {
    const parsed = parseQuickMessage('aluguel R$ 1.500,00 pendente', context);
    assert.equal(parsed.description, 'Aluguel');
    assert.equal(parsed.amountCents, 150000);
    assert.equal(parsed.status, 'pending');
    assert.equal(parsed.categoryId, 5);
  });

  it('ignora cartão arquivado e reconhece conta ativa', () => {
    const parsed = parseQuickMessage('padaria 15,00 carteira', context);
    assert.equal(parsed.accountId, 10);
    assert.equal(parsed.creditCardId, null);

    const archived = parseQuickMessage('café 12 antigo', context);
    assert.equal(archived.creditCardId, null);
  });

  it('interpreta compras recorrentes mensais e anuais', () => {
    const monthly = parseQuickMessage('netflix 55,90 mensal nubank', context);
    assert.equal(monthly.recurrenceFrequency, 'monthly');
    assert.equal(monthly.amountCents, 5590);
    assert.equal(monthly.creditCardId, 20);
    assert.equal(monthly.description, 'Netflix');

    const yearly = parseQuickMessage('seguro 1200 anual', context);
    assert.equal(yearly.recurrenceFrequency, 'yearly');
    assert.equal(yearly.amountCents, 120000);
    assert.equal(yearly.description, 'Seguro');
  });

  it('falha com ValidationError quando não há valor válido', () => {
    assert.throws(() => parseQuickMessage('almoço sem valor', context), ValidationError);
    assert.throws(() => parseQuickMessage('   ', context), ValidationError);
  });
});
