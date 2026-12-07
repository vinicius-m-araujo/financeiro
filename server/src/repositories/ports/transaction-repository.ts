import type {
  TransactionRecord,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from '../../domain/types.js';

export interface TransactionFilter {
  month: string;
  type?: TransactionType;
  status?: TransactionStatus;
  categoryId?: number;
  accountId?: number;
  creditCardId?: number;
}

export interface CreateTransactionInput {
  description: string;
  type: TransactionType;
  amountCents: number;
  transactionDate: string;
  competenceMonth: string;
  status: TransactionStatus;
  categoryId: number | null;
  accountId: number | null;
  creditCardId: number | null;
  installmentGroupId?: number | null;
  installmentNumber?: number | null;
  recurringRuleId?: number | null;
  source?: TransactionSource;
  notes?: string | null;
}

export interface UpdateTransactionInput {
  description?: string;
  type?: TransactionType;
  amountCents?: number;
  transactionDate?: string;
  competenceMonth?: string;
  status?: TransactionStatus;
  categoryId?: number | null;
  accountId?: number | null;
  creditCardId?: number | null;
  notes?: string | null;
}

export interface TransactionReader {
  listByFilter(filter: TransactionFilter): TransactionRecord[];
  listByMonthRange(startMonth: string, endMonth: string): TransactionRecord[];
  findById(id: number): TransactionRecord | null;
  findByRecurringRuleAndMonth(recurringRuleId: number, competenceMonth: string): TransactionRecord | null;
}

export interface PropagateRecurringTransactionInput {
  description?: string;
  type?: TransactionType;
  amountCents?: number;
  dayOfMonth?: number;
  categoryId?: number | null;
  accountId?: number | null;
  creditCardId?: number | null;
}

export interface TransactionWriter {
  create(input: CreateTransactionInput): TransactionRecord;
  createMany(inputs: CreateTransactionInput[]): TransactionRecord[];
  update(id: number, input: UpdateTransactionInput): TransactionRecord | null;
  updateStatus(id: number, status: TransactionStatus): TransactionRecord | null;
  markCardInvoicePaid(creditCardId: number, competenceMonth: string): number;
  updatePendingByRecurringRule(
    recurringRuleId: number,
    fromMonth: string,
    input: PropagateRecurringTransactionInput,
  ): number;
  deletePendingByRecurringRule(recurringRuleId: number): number;
  delete(id: number): boolean;
}

export interface TransactionRepository extends TransactionReader, TransactionWriter {}
