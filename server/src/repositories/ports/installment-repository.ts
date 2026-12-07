import type { InstallmentGroupRecord, TransactionRecord } from '../../domain/types.js';
import type { CreateTransactionInput } from './transaction-repository.js';

export interface CreateInstallmentGroupInput {
  description: string;
  totalAmountCents: number;
  installmentCount: number;
  creditCardId: number | null;
  categoryId: number | null;
  purchaseDate: string;
  firstCompetenceMonth: string;
}

export interface InstallmentRepository {
  listGroups(): InstallmentGroupRecord[];
  findGroupById(id: number): InstallmentGroupRecord | null;
  createGroupWithTransactions(
    group: CreateInstallmentGroupInput,
    installments: Omit<CreateTransactionInput, 'installmentGroupId'>[],
  ): { group: InstallmentGroupRecord; transactions: TransactionRecord[] };
  deleteGroup(id: number): boolean;
}
