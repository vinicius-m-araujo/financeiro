import { apiRequest } from './client';

export type AnnualGoalOwner = 'couple' | 'vinicius' | 'luiza';
export type AnnualGoalCategory =
  | 'health'
  | 'finance'
  | 'travel'
  | 'home'
  | 'study'
  | 'couple'
  | 'personal';
export type AnnualGoalType = 'numeric' | 'checklist';

export interface AnnualGoal {
  id: number;
  year: number;
  title: string;
  owner: AnnualGoalOwner;
  category: AnnualGoalCategory;
  goalType: AnnualGoalType;
  currentValue: number;
  targetValue: number;
  initialValue: number | null;
  unit: string | null;
  targetDate: string | null;
  notes: string | null;
  isCompleted: boolean;
  createdAt: string;
  progressPercent: number;
}

export interface AnnualGoalCheckin {
  id: number;
  goalId: number;
  value: number;
  checkinDate: string;
  notes: string | null;
  createdAt: string;
}

export interface AnnualGoalsResponse {
  year: number;
  items: AnnualGoal[];
  totalCount: number;
  completedCount: number;
  overallProgressPercent: number;
}

export interface CreateAnnualGoalPayload {
  year?: number;
  title: string;
  owner: AnnualGoalOwner;
  category: AnnualGoalCategory;
  goalType: AnnualGoalType;
  currentValue?: number;
  targetValue?: number;
  initialValue?: number | null;
  unit?: string | null;
  targetDate?: string | null;
  notes?: string | null;
}

export interface UpdateAnnualGoalPayload {
  year?: number;
  title?: string;
  owner?: AnnualGoalOwner;
  category?: AnnualGoalCategory;
  currentValue?: number;
  targetValue?: number;
  initialValue?: number | null;
  unit?: string | null;
  targetDate?: string | null;
  notes?: string | null;
  isCompleted?: boolean;
}

export interface RecordAnnualGoalCheckinPayload {
  value: number;
  checkinDate?: string;
  notes?: string | null;
}

export function fetchAnnualGoals(
  year: number,
  owner: 'all' | AnnualGoalOwner = 'all',
): Promise<AnnualGoalsResponse> {
  return apiRequest<AnnualGoalsResponse>(
    `/api/annual-goals?year=${year}&owner=${encodeURIComponent(owner)}`,
  );
}

export function createAnnualGoal(payload: CreateAnnualGoalPayload): Promise<AnnualGoal> {
  return apiRequest<AnnualGoal>('/api/annual-goals', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAnnualGoal(
  id: number,
  payload: UpdateAnnualGoalPayload,
): Promise<AnnualGoal> {
  return apiRequest<AnnualGoal>(`/api/annual-goals/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAnnualGoal(id: number): Promise<void> {
  return apiRequest<void>(`/api/annual-goals/${id}`, { method: 'DELETE' });
}

export async function fetchAnnualGoalCheckins(goalId: number): Promise<AnnualGoalCheckin[]> {
  const data = await apiRequest<{ items: AnnualGoalCheckin[] }>(
    `/api/annual-goals/${goalId}/checkins`,
  );
  return data.items;
}

export function recordAnnualGoalCheckin(
  goalId: number,
  payload: RecordAnnualGoalCheckinPayload,
): Promise<{ goal: AnnualGoal; checkin: AnnualGoalCheckin }> {
  return apiRequest<{ goal: AnnualGoal; checkin: AnnualGoalCheckin }>(
    `/api/annual-goals/${goalId}/checkins`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}
