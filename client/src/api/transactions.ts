import { apiRequest } from './client';
import type { Transaction, TransactionStatus, TransactionType } from './types';

export interface TransactionQuery {
  month: string;
  type?: TransactionType;
  status?: TransactionStatus;
  categoryId?: number;
  accountId?: number;
  creditCardId?: number;
}

export interface SaveTransactionPayload {
  description: string;
  type: TransactionType;
  amountCents: number;
  transactionDate: string;
  competenceMonth?: string;
  status: TransactionStatus;
  categoryId?: number | null;
  accountId?: number | null;
  creditCardId?: number | null;
  notes?: string | null;
  applyToFuture?: boolean;
}

export async function fetchTransactions(query: TransactionQuery): Promise<Transaction[]> {
  const params = new URLSearchParams({ month: query.month });
  if (query.type) params.set('type', query.type);
  if (query.status) params.set('status', query.status);
  if (query.categoryId !== undefined) params.set('categoryId', String(query.categoryId));
  if (query.accountId !== undefined) params.set('accountId', String(query.accountId));
  if (query.creditCardId !== undefined) params.set('creditCardId', String(query.creditCardId));

  const data = await apiRequest<{ items: Transaction[] }>(`/api/transactions?${params.toString()}`);
  return data.items;
}

export function createTransaction(payload: SaveTransactionPayload): Promise<Transaction> {
  return apiRequest<Transaction>('/api/transactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTransaction(
  id: number,
  payload: Partial<SaveTransactionPayload>,
): Promise<Transaction> {
  return apiRequest<Transaction>(`/api/transactions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function toggleTransactionStatus(
  id: number,
  status: TransactionStatus,
): Promise<Transaction> {
  return apiRequest<Transaction>(`/api/transactions/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function deleteTransaction(id: number): Promise<void> {
  return apiRequest<void>(`/api/transactions/${id}`, { method: 'DELETE' });
}
