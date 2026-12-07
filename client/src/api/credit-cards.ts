import { apiRequest } from './client';
import type { CreditCard, Transaction } from './types';

export interface SaveCreditCardPayload {
  name: string;
  closingDay: number;
  dueDay: number;
  limitCents?: number | null;
  color: string;
}

export interface CardInvoiceResponse {
  card: CreditCard;
  month: string;
  totalCents: number;
  paidCents: number;
  pendingCents: number;
  items: Transaction[];
}

export async function fetchCreditCards(includeArchived = false): Promise<CreditCard[]> {
  const query = includeArchived ? '?includeArchived=true' : '';
  const data = await apiRequest<{ items: CreditCard[] }>(`/api/credit-cards${query}`);
  return data.items;
}

export function createCreditCard(payload: SaveCreditCardPayload): Promise<CreditCard> {
  return apiRequest<CreditCard>('/api/credit-cards', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCreditCard(
  id: number,
  payload: Partial<SaveCreditCardPayload> & { isArchived?: boolean },
): Promise<CreditCard> {
  return apiRequest<CreditCard>(`/api/credit-cards/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteCreditCard(id: number): Promise<void> {
  return apiRequest<void>(`/api/credit-cards/${id}`, { method: 'DELETE' });
}

export function fetchCardInvoice(cardId: number, month: string): Promise<CardInvoiceResponse> {
  return apiRequest<CardInvoiceResponse>(
    `/api/credit-cards/${cardId}/invoice?month=${encodeURIComponent(month)}`,
  );
}

export function payCardInvoice(cardId: number, month: string): Promise<{ updatedCount: number }> {
  return apiRequest<{ updatedCount: number }>(`/api/credit-cards/${cardId}/invoice/pay`, {
    method: 'POST',
    body: JSON.stringify({ month }),
  });
}
