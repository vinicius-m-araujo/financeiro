export type CategoryType = 'income' | 'expense' | 'both';
export type AccountType = 'checking' | 'wallet' | 'savings' | 'other';
export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'pending' | 'paid';
export type TransactionSource = 'manual' | 'csv' | 'recurring' | 'plan';
export type RecurrenceFrequency = 'monthly' | 'yearly';
export type PlanPriority = 'low' | 'medium' | 'high';
export type PlanStatus = 'planned' | 'converted' | 'discarded';

export interface Category {
  id: number;
  name: string;
  type: CategoryType;
  color: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Account {
  id: number;
  name: string;
  type: AccountType;
  color: string;
  isArchived: boolean;
  createdAt: string;
}

export interface CreditCard {
  id: number;
  name: string;
  closingDay: number;
  dueDay: number;
  limitCents: number | null;
  color: string;
  isArchived: boolean;
  createdAt: string;
}

export interface Transaction {
  id: number;
  description: string;
  type: TransactionType;
  amountCents: number;
  transactionDate: string;
  competenceMonth: string;
  status: TransactionStatus;
  categoryId: number | null;
  accountId: number | null;
  creditCardId: number | null;
  installmentGroupId: number | null;
  installmentNumber: number | null;
  recurringRuleId: number | null;
  source: TransactionSource;
  notes: string | null;
  createdAt: string;
  installmentCount?: number | null;
}

export interface MonthlySummary {
  realizedIncomeCents: number;
  projectedIncomeCents: number;
  realizedExpenseCents: number;
  projectedExpenseCents: number;
  realizedBalanceCents: number;
  projectedBalanceCents: number;
}

export interface OverviewResponse {
  month: string;
  summary: MonthlySummary;
  counts: {
    categories: number;
    creditCards: number;
    purchasePlans: number;
    monthTransactions: number;
  };
}

export interface HealthResponse {
  status: string;
  database: string;
}
