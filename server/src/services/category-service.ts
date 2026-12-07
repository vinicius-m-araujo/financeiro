import { NotFoundError, ValidationError } from '../domain/errors.js';
import type { CategoryRecord, CategoryType } from '../domain/types.js';
import type { CategoryRepository } from '../repositories/ports/category-repository.js';

export class CategoryService {
  constructor(private readonly repo: CategoryRepository) {}

  list(): CategoryRecord[] {
    return this.repo.list();
  }

  create(input: { name: string; type: CategoryType; color: string }): CategoryRecord {
    const name = input.name.trim();
    if (!name) {
      throw new ValidationError('O nome da categoria é obrigatório.');
    }
    return this.repo.create({
      name,
      type: input.type,
      color: input.color.trim() || '#64748b',
    });
  }

  update(
    id: number,
    input: { name?: string; type?: CategoryType; color?: string },
  ): CategoryRecord {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('Categoria não encontrada.');
    }

    const patch: { name?: string; type?: CategoryType; color?: string } = {};
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (!trimmed) {
        throw new ValidationError('O nome da categoria não pode ser vazio.');
      }
      patch.name = trimmed;
    }
    if (input.type !== undefined) patch.type = input.type;
    if (input.color !== undefined) patch.color = input.color.trim() || existing.color;

    const updated = this.repo.update(id, patch);
    if (!updated) {
      throw new NotFoundError('Categoria não encontrada.');
    }
    return updated;
  }

  delete(id: number): void {
    const deleted = this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Categoria não encontrada.');
    }
  }
}
