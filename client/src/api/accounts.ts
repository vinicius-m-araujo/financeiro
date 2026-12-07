import { apiRequest } from './client';
import type { Account, AccountType } from './types';

export interface SaveAccountPayload {
  name: string;
  type: AccountType;
  color: string;
}

export async function fetchAccounts(includeArchived = false): Promise<Account[]> {
  const query = includeArchived ? '?includeArchived=true' : '';
  const data = await apiRequest<{ items: Account[] }>(`/api/accounts${query}`);
  return data.items;
}

export function createAccount(payload: SaveAccountPayload): Promise<Account> {
  return apiRequest<Account>('/api/accounts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAccount(
  id: number,
  payload: Partial<SaveAccountPayload> & { isArchived?: boolean },
): Promise<Account> {
  return apiRequest<Account>(`/api/accounts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAccount(id: number): Promise<void> {
  return apiRequest<void>(`/api/accounts/${id}`, { method: 'DELETE' });
}
