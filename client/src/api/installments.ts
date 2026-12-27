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

export interface InstallmentGroupSummary {
  group: InstallmentGroup;
  paidCount: number;
  pendingCount: number;
  futurePendingCount: number;
  remainingAmountCents: number;
  nextPendingMonth: string | null;
  lastPendingMonth: string | null;
}

export interface InstallmentGroupDetail {
  group: InstallmentGroup;
  summary: InstallmentGroupSummary;
  transactions: Transaction[];
}

export interface InstallmentAdvanceSuggestion {
  groupId: number;
  description: string;
  creditCardId: number | null;
  suggestedCount: number;
  totalRemainingCount: number;
  closesPurchase: boolean;
  transactionIds: number[];
  freedMonths: string[];
  totalCostCents: number;
  remainingSafeBalanceCents: number;
  reason: string;
}

export interface InstallmentSuggestionsResponse {
  month: string;
  realizedIncomeCents: number;
  committedExpenseCents: number;
  safeAvailableCents: number;
  reservePercent: number;
  reserveCents: number;
  usableSurplusCents: number;
  suggestions: InstallmentAdvanceSuggestion[];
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

export interface AdvanceInstallmentsPayload {
  targetMonth?: string;
  strategy?: 'last' | 'next';
  count?: number;
  transactionIds?: number[];
  markAsPaid?: boolean;
  discountCents?: number;
}

export interface AdvanceInstallmentsResult {
  group: InstallmentGroup;
  advancedTransactions: Transaction[];
  totalOriginalCents: number;
  totalDiscountCents: number;
  totalFinalCents: number;
  freedMonths: string[];
}

export async function fetchInstallmentGroups(): Promise<InstallmentGroup[]> {
  const data = await apiRequest<{ items: InstallmentGroup[] }>('/api/installments');
  return data.items;
}

export async function fetchInstallmentsOverview(
  month: string,
): Promise<{ items: InstallmentGroup[]; summaries: InstallmentGroupSummary[] }> {
  return apiRequest<{ items: InstallmentGroup[]; summaries: InstallmentGroupSummary[] }>(
    `/api/installments?month=${encodeURIComponent(month)}`,
  );
}

export async function fetchInstallmentGroupDetail(
  id: number,
  month: string,
): Promise<InstallmentGroupDetail> {
  return apiRequest<InstallmentGroupDetail>(
    `/api/installments/${id}?month=${encodeURIComponent(month)}`,
  );
}

export async function fetchInstallmentSuggestions(
  month: string,
  reservePercent = 20,
): Promise<InstallmentSuggestionsResponse> {
  return apiRequest<InstallmentSuggestionsResponse>(
    `/api/installments/suggestions?month=${encodeURIComponent(month)}&reservePercent=${reservePercent}`,
  );
}

export function advanceInstallments(
  id: number,
  payload: AdvanceInstallmentsPayload,
): Promise<AdvanceInstallmentsResult> {
  return apiRequest<AdvanceInstallmentsResult>(`/api/installments/${id}/advance`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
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
