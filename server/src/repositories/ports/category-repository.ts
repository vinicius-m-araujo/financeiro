import type { CategoryRecord, CategoryType } from '../../domain/types.js';

export interface CreateCategoryInput {
  name: string;
  type: CategoryType;
  color: string;
}

export interface UpdateCategoryInput {
  name?: string;
  type?: CategoryType;
  color?: string;
}

export interface CategoryReader {
  list(): CategoryRecord[];
  findById(id: number): CategoryRecord | null;
  count(): number;
}

export interface CategoryRepository extends CategoryReader {
  create(input: CreateCategoryInput): CategoryRecord;
  update(id: number, input: UpdateCategoryInput): CategoryRecord | null;
  delete(id: number): boolean;
}
