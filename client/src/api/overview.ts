import { apiRequest } from './client';
import type { HealthResponse, OverviewResponse } from './types';

export function fetchHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/api/health');
}

export function fetchOverview(month: string): Promise<OverviewResponse> {
  return apiRequest<OverviewResponse>(`/api/overview?month=${encodeURIComponent(month)}`);
}
