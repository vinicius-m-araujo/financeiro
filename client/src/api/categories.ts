import { apiRequest } from './client';
import type { Category, CategoryType } from './types';

export interface SaveCategoryPayload {
  name: string;
  type: CategoryType;
  color: string;
}

export async function fetchCategories(): Promise<Category[]> {
  const data = await apiRequest<{ items: Category[] }>('/api/categories');
  return data.items;
}

export function createCategory(payload: SaveCategoryPayload): Promise<Category> {
  return apiRequest<Category>('/api/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCategory(id: number, payload: Partial<SaveCategoryPayload>): Promise<Category> {
  return apiRequest<Category>(`/api/categories/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteCategory(id: number): Promise<void> {
  return apiRequest<void>(`/api/categories/${id}`, { method: 'DELETE' });
}
