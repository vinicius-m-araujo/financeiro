import { apiRequest } from './client';
import type { Transaction } from './types';

export interface InstallmentGroup {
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

export interface CreateInstallmentPayload {
  description: string;
  totalAmountCents: number;
  installmentCount: number;
  paidInstallmentsCount?: number;
  purchaseDate: string;
  creditCardId?: number | null;
  accountId?: number | null;
  categoryId?: number | null;
  firstCompetenceMonth?: string;
  notes?: string | null;
}

export async function fetchInstallmentGroups(): Promise<InstallmentGroup[]> {
  const data = await apiRequest<{ items: InstallmentGroup[] }>('/api/installments');
  return data.items;
}

export function createInstallmentPurchase(
  payload: CreateInstallmentPayload,
): Promise<{ group: InstallmentGroup; transactions: Transaction[] }> {
  return apiRequest<{ group: InstallmentGroup; transactions: Transaction[] }>('/api/installments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteInstallmentGroup(id: number): Promise<void> {
  return apiRequest<void>(`/api/installments/${id}`, { method: 'DELETE' });
}
