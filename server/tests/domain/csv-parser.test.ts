import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GenericBrazilianCsvParser, generateCsvTemplate } from '../../src/domain/csv-parser.js';

describe('GenericBrazilianCsvParser', () => {
  it('interpreta CSV brasileiro com ponto e vírgula, datas DD/MM/YYYY e valores em R$', () => {
    const parser = new GenericBrazilianCsvParser();
    const csv = [
      'Data;Descrição;Valor',
      '07/12/2026;"Mercado; Bairro";-154,90',
      '05/12/2026;Salário;5.000,00',
    ].join('\n');

    const result = parser.parse(csv);
    assert.equal(result.errors.length, 0);
    assert.equal(result.rows.length, 2);
    assert.deepEqual(result.rows[0], {
      lineNumber: 2,
      transactionDate: '2026-12-07',
      description: 'Mercado; Bairro',
      type: 'expense',
      amountCents: 15490,
    });
    assert.deepEqual(result.rows[1], {
      lineNumber: 3,
      transactionDate: '2026-12-05',
      description: 'Salário',
      type: 'income',
      amountCents: 500000,
    });
  });

  it('permite inverter o sinal para faturas de cartão com compras positivas', () => {
    const parser = new GenericBrazilianCsvParser();
    const csv = ['date,title,amount', '2026-12-12,Restaurante,89.50'].join('\n');

    const result = parser.parse(csv, {
      dateColumn: 'date',
      descriptionColumn: 'title',
      amountColumn: 'amount',
      invertSign: true,
    });

    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].type, 'expense');
    assert.equal(result.rows[0].amountCents, 8950);
  });

  it('gera modelo de planilha CSV válido e compatível com o parser', () => {
    const parser = new GenericBrazilianCsvParser();
    const template = generateCsvTemplate();
    const result = parser.parse(template);

    assert.equal(result.errors.length, 0);
    assert.equal(result.rows.length, 4);
    assert.equal(result.rows[0].type, 'income');
    assert.equal(result.rows[0].amountCents, 500000);
    assert.equal(result.rows[1].type, 'expense');
    assert.equal(result.rows[1].amountCents, 32050);
  });
});
