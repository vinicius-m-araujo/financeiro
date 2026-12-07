import { apiRequest } from './client';
import type { RecurrenceFrequency, Transaction, TransactionStatus, TransactionType } from './types';

export interface RecurringRule {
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

export interface SaveRecurrencePayload {
  description: string;
  type: TransactionType;
  amountCents: number;
  frequency: RecurrenceFrequency;
  dayOfMonth: number;
  categoryId?: number | null;
  accountId?: number | null;
  creditCardId?: number | null;
  startMonth: string;
  endMonth?: string | null;
  initialStatus?: TransactionStatus;
}

export async function fetchRecurrences(): Promise<RecurringRule[]> {
  const data = await apiRequest<{ items: RecurringRule[] }>('/api/recurrences');
  return data.items;
}

export function createRecurrence(payload: SaveRecurrencePayload): Promise<RecurringRule> {
  return apiRequest<RecurringRule>('/api/recurrences', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateRecurrence(
  id: number,
  payload: Partial<SaveRecurrencePayload> & { isActive?: boolean },
): Promise<RecurringRule> {
  return apiRequest<RecurringRule>(`/api/recurrences/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteRecurrence(id: number): Promise<void> {
  return apiRequest<void>(`/api/recurrences/${id}`, { method: 'DELETE' });
}

export function materializeRecurrences(month: string): Promise<{ created: Transaction[] }> {
  return apiRequest<{ created: Transaction[] }>('/api/recurrences/materialize', {
    method: 'POST',
    body: JSON.stringify({ month }),
  });
}
