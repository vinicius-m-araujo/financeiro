import { apiRequest } from './client';

export interface MonthlyProjectionPoint {
  month: string;
  incomeCents: number;
  baseExpenseCents: number;
  installmentsExpenseCents: number;
  recurringIncomeCents: number;
  recurringExpenseCents: number;
  simulatedPlansExpenseCents: number;
  totalIncomeCents: number;
  totalExpenseCents: number;
  balanceWithoutPlansCents: number;
  balanceWithPlansCents: number;
}

export interface ProjectionResponse {
  startMonth: string;
  monthsCount: number;
  points: MonthlyProjectionPoint[];
}

export function fetchProjection(startMonth: string, months: 6 | 12): Promise<ProjectionResponse> {
  return apiRequest<ProjectionResponse>(
    `/api/projection?startMonth=${encodeURIComponent(startMonth)}&months=${months}`,
  );
}
