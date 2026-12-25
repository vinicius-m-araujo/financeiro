import { apiRequest } from './client';

export type SavingsMovementType = 'deposit' | 'withdraw';

export interface SavingsBox {
  id: number;
  name: string;
  targetAmountCents: number;
  currentAmountCents: number;
  targetMonth: string | null;
  color: string;
  notes: string | null;
  isArchived: boolean;
  createdAt: string;
  remainingCents: number;
  progressPercent: number;
  monthlySuggestedCents: number | null;
}

export interface SavingsBoxMovement {
  id: number;
  boxId: number;
  type: SavingsMovementType;
  amountCents: number;
  movementDate: string;
  notes: string | null;
  createdAt: string;
}

export interface SavingsBoxesResponse {
  items: SavingsBox[];
  totalSavedCents: number;
  totalTargetCents: number;
}

export interface CreateSavingsBoxPayload {
  name: string;
  targetAmountCents: number;
  initialAmountCents?: number;
  targetMonth?: string | null;
  monthlyContributionCents?: number | null;
  createRecurringExpense?: boolean;
  color?: string;
  notes?: string | null;
}

export interface RecordSavingsMovementPayload {
  type: SavingsMovementType;
  amountCents: number;
  movementDate?: string;
  notes?: string | null;
  createTransaction?: boolean;
}

export function fetchSavingsBoxes(): Promise<SavingsBoxesResponse> {
  return apiRequest<SavingsBoxesResponse>('/api/savings-boxes');
}

export function createSavingsBox(payload: CreateSavingsBoxPayload): Promise<SavingsBox> {
  return apiRequest<SavingsBox>('/api/savings-boxes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteSavingsBox(id: number): Promise<void> {
  return apiRequest<void>(`/api/savings-boxes/${id}`, { method: 'DELETE' });
}

export async function fetchSavingsMovements(boxId: number): Promise<SavingsBoxMovement[]> {
  const data = await apiRequest<{ items: SavingsBoxMovement[] }>(
    `/api/savings-boxes/${boxId}/movements`,
  );
  return data.items;
}

export function recordSavingsMovement(
  boxId: number,
  payload: RecordSavingsMovementPayload,
): Promise<{ box: SavingsBox; movement: SavingsBoxMovement }> {
  return apiRequest<{ box: SavingsBox; movement: SavingsBoxMovement }>(
    `/api/savings-boxes/${boxId}/movements`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}
