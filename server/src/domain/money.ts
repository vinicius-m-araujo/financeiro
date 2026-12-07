import { ValidationError } from './errors.js';

/**
 * Garante que o valor monetário é um inteiro positivo em centavos.
 */
export function assertPositiveCents(amountCents: number, fieldName = 'valor'): number {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new ValidationError(`O campo "${fieldName}" deve ser um inteiro positivo em centavos.`);
  }
  return amountCents;
}

/**
 * Divide um total em centavos em N parcelas inteiras cuja soma é exatamente igual ao total.
 * O resto inteiro é alocado deterministicamente na primeira parcela.
 */
export function splitInstallmentsCents(totalAmountCents: number, installmentCount: number): number[] {
  assertPositiveCents(totalAmountCents, 'totalAmountCents');
  if (!Number.isInteger(installmentCount) || installmentCount < 1 || installmentCount > 120) {
    throw new ValidationError('O número de parcelas deve estar entre 1 e 120.');
  }

  const base = Math.floor(totalAmountCents / installmentCount);
  const remainder = totalAmountCents % installmentCount;

  return Array.from({ length: installmentCount }, (_, index) => (index === 0 ? base + remainder : base));
}

/**
 * Converte uma string monetária brasileira ou internacional (ex: "1.234,56", "-45,90", "123.45")
 * para centavos inteiros sem arredondamento de ponto flutuante.
 */
export function parseMoneyToCents(raw: string): number {
  const cleaned = raw.trim().replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!cleaned) {
    throw new ValidationError('Valor monetário vazio.');
  }

  const negative = cleaned.startsWith('-');
  const unsigned = cleaned.replace(/^[+-]/, '');

  let normalized: string;
  if (unsigned.includes(',') && unsigned.includes('.')) {
    // Decide pelo último separador qual é decimal
    const lastComma = unsigned.lastIndexOf(',');
    const lastDot = unsigned.lastIndexOf('.');
    if (lastComma > lastDot) {
      normalized = unsigned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = unsigned.replace(/,/g, '');
    }
  } else if (unsigned.includes(',')) {
    normalized = unsigned.replace(',', '.');
  } else {
    normalized = unsigned;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new ValidationError(`Formato monetário inválido: "${raw}".`);
  }

  const [whole, frac = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return negative ? -cents : cents;
}
