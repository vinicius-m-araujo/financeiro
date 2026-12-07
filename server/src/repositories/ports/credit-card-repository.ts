import type { CreditCardRecord } from '../../domain/types.js';

export interface CreateCreditCardInput {
  name: string;
  closingDay: number;
  dueDay: number;
  limitCents: number | null;
  color: string;
}

export interface UpdateCreditCardInput {
  name?: string;
  closingDay?: number;
  dueDay?: number;
  limitCents?: number | null;
  color?: string;
  isArchived?: boolean;
}

export interface CreditCardReader {
  list(includeArchived?: boolean): CreditCardRecord[];
  findById(id: number): CreditCardRecord | null;
}

export interface CreditCardRepository extends CreditCardReader {
  create(input: CreateCreditCardInput): CreditCardRecord;
  update(id: number, input: UpdateCreditCardInput): CreditCardRecord | null;
  delete(id: number): boolean;
}
