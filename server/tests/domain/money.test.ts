import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ValidationError } from '../../src/domain/errors.js';
import { parseMoneyToCents, splitInstallmentsCents } from '../../src/domain/money.js';

describe('money domain helpers', () => {
  it('divide parcelas em centavos mantendo a soma exata', () => {
    const parts = splitInstallmentsCents(10000, 3);
    assert.deepEqual(parts, [3334, 3333, 3333]);
    assert.equal(
      parts.reduce((acc, v) => acc + v, 0),
      10000,
    );
  });

  it('divide parcela única sem alteração', () => {
    assert.deepEqual(splitInstallmentsCents(4599, 1), [4599]);
  });

  it('rejeita valores não positivos ou contagem inválida', () => {
    assert.throws(() => splitInstallmentsCents(0, 2), ValidationError);
    assert.throws(() => splitInstallmentsCents(1000, 0), ValidationError);
    assert.throws(() => splitInstallmentsCents(10.5, 2), ValidationError);
  });

  it('converte strings BRL e decimais para centavos inteiros', () => {
    assert.equal(parseMoneyToCents('R$ 1.234,56'), 123456);
    assert.equal(parseMoneyToCents('-45,90'), -4590);
    assert.equal(parseMoneyToCents('123.45'), 12345);
    assert.equal(parseMoneyToCents('50'), 5000);
  });
});
