import type { AccountRecord, AccountType } from '../../domain/types.js';

export interface CreateAccountInput {
  name: string;
  type: AccountType;
  color: string;
}

export interface UpdateAccountInput {
  name?: string;
  type?: AccountType;
  color?: string;
  isArchived?: boolean;
}

export interface AccountReader {
  list(includeArchived?: boolean): AccountRecord[];
  findById(id: number): AccountRecord | null;
}

export interface AccountRepository extends AccountReader {
  create(input: CreateAccountInput): AccountRecord;
  update(id: number, input: UpdateAccountInput): AccountRecord | null;
  delete(id: number): boolean;
}
