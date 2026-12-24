export type CategoryType = 'income' | 'expense' | 'both';
export type AccountType = 'checking' | 'wallet' | 'savings' | 'other';
export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'pending' | 'paid';
export type TransactionSource = 'manual' | 'csv' | 'recurring' | 'plan' | 'telegram';
export type RecurrenceFrequency = 'monthly' | 'yearly';
export type PlanPriority = 'low' | 'medium' | 'high';
export type PlanStatus = 'planned' | 'converted' | 'discarded';
export type SavingsMovementType = 'deposit' | 'withdraw';

export interface CategoryRecord {
  id: number;
  name: string;
  type: CategoryType;
  color: string;
  isDefault: boolean;
  createdAt: string;
}

export interface AccountRecord {
  id: number;
  name: string;
  type: AccountType;
  color: string;
  isArchived: boolean;
  createdAt: string;
}

export interface CreditCardRecord {
  id: number;
  name: string;
  closingDay: number;
  dueDay: number;
  limitCents: number | null;
  color: string;
  isArchived: boolean;
  createdAt: string;
}

export interface InstallmentGroupRecord {
  id: number;
  description: string;
  totalAmountCents: number;
  installmentCount: number;
  creditCardId: number | null;
  categoryId: number | null;
  purchaseDate: string;
  firstCompetenceMonth: string;
  createdAt: string;
}

export interface RecurringRuleRecord {
  id: number;
  description: string;
  type: TransactionType;
  amountCents: number;
  frequency: RecurrenceFrequency;
  dayOfMonth: number;
  categoryId: number | null;
  accountId: number | null;
  creditCardId: number | null;
  startMonth: string;
  endMonth: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface TransactionRecord {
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
  installmentCount: number | null;
  recurringRuleId: number | null;
  source: TransactionSource;
  notes: string | null;
  createdAt: string;
}

export interface PurchasePlanRecord {
  id: number;
  name: string;
  estimatedAmountCents: number;
  installmentCount: number;
  creditCardId: number | null;
  categoryId: number | null;
  plannedStartMonth: string;
  priority: PlanPriority;
  isSimulated: boolean;
  status: PlanStatus;
  notes: string | null;
  createdAt: string;
}

export interface MonthlySummary {
  realizedIncomeCents: number;
  projectedIncomeCents: number;
  realizedExpenseCents: number;
  projectedExpenseCents: number;
  realizedBalanceCents: number;
  projectedBalanceCents: number;
}

export interface SavingsBoxRecord {
  id: number;
  name: string;
  targetAmountCents: number;
  currentAmountCents: number;
  targetMonth: string | null;
  color: string;
  notes: string | null;
  isArchived: boolean;
  createdAt: string;
}

export interface SavingsBoxMovementRecord {
  id: number;
  boxId: number;
  type: SavingsMovementType;
  amountCents: number;
  movementDate: string;
  notes: string | null;
  createdAt: string;
}
