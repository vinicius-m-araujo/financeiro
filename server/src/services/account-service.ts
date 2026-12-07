import { NotFoundError, ValidationError } from '../domain/errors.js';
import type { AccountRecord, AccountType } from '../domain/types.js';
import type { AccountRepository } from '../repositories/ports/account-repository.js';

export class AccountService {
  constructor(private readonly repo: AccountRepository) {}

  list(includeArchived = false): AccountRecord[] {
    return this.repo.list(includeArchived);
  }

  create(input: { name: string; type: AccountType; color: string }): AccountRecord {
    const name = input.name.trim();
    if (!name) {
      throw new ValidationError('O nome da conta é obrigatório.');
    }
    return this.repo.create({
      name,
      type: input.type,
      color: input.color.trim() || '#0ea5e9',
    });
  }

  update(
    id: number,
    input: { name?: string; type?: AccountType; color?: string; isArchived?: boolean },
  ): AccountRecord {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('Conta não encontrada.');
    }

    const patch: { name?: string; type?: AccountType; color?: string; isArchived?: boolean } = {};
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (!trimmed) {
        throw new ValidationError('O nome da conta não pode ser vazio.');
      }
      patch.name = trimmed;
    }
    if (input.type !== undefined) patch.type = input.type;
    if (input.color !== undefined) patch.color = input.color.trim() || existing.color;
    if (input.isArchived !== undefined) patch.isArchived = input.isArchived;

    const updated = this.repo.update(id, patch);
    if (!updated) {
      throw new NotFoundError('Conta não encontrada.');
    }
    return updated;
  }

  delete(id: number): void {
    const deleted = this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Conta não encontrada.');
    }
  }
}
