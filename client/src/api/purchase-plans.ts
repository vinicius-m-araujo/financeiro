import { apiRequest } from './client';
import type { PlanPriority, PlanStatus } from './types';

export interface PurchasePlan {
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

export interface SavePurchasePlanPayload {
  name: string;
  estimatedAmountCents: number;
  installmentCount: number;
  creditCardId?: number | null;
  categoryId?: number | null;
  plannedStartMonth: string;
  priority: PlanPriority;
  isSimulated?: boolean;
  notes?: string | null;
}

export async function fetchPurchasePlans(): Promise<PurchasePlan[]> {
  const data = await apiRequest<{ items: PurchasePlan[] }>('/api/purchase-plans');
  return data.items;
}

export function createPurchasePlan(payload: SavePurchasePlanPayload): Promise<PurchasePlan> {
  return apiRequest<PurchasePlan>('/api/purchase-plans', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updatePurchasePlan(
  id: number,
  payload: Partial<SavePurchasePlanPayload> & { status?: PlanStatus },
): Promise<PurchasePlan> {
  return apiRequest<PurchasePlan>(`/api/purchase-plans/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function convertPurchasePlan(id: number, purchaseDate?: string): Promise<PurchasePlan> {
  return apiRequest<PurchasePlan>(`/api/purchase-plans/${id}/convert`, {
    method: 'POST',
    body: JSON.stringify({ purchaseDate }),
  });
}

export function deletePurchasePlan(id: number): Promise<void> {
  return apiRequest<void>(`/api/purchase-plans/${id}`, { method: 'DELETE' });
}
