import { asc, eq } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { accounts } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import type { AccountRecord } from '../../domain/types.js';
import type {
  AccountRepository,
  CreateAccountInput,
  UpdateAccountInput,
} from '../ports/account-repository.js';

export class SqliteAccountRepository implements AccountRepository {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  list(includeArchived = false): AccountRecord[] {
    if (includeArchived) {
      return this.db.select().from(accounts).orderBy(asc(accounts.name)).all();
    }
    return this.db
      .select()
      .from(accounts)
      .where(eq(accounts.isArchived, false))
      .orderBy(asc(accounts.name))
      .all();
  }

  findById(id: number): AccountRecord | null {
    return this.db.select().from(accounts).where(eq(accounts.id, id)).get() ?? null;
  }

  create(input: CreateAccountInput): AccountRecord {
    return this.db
      .insert(accounts)
      .values({
        name: input.name,
        type: input.type,
        color: input.color,
      })
      .returning()
      .get();
  }

  update(id: number, input: UpdateAccountInput): AccountRecord | null {
    const updated = this.db
      .update(accounts)
      .set(input)
      .where(eq(accounts.id, id))
      .returning()
      .get();
    return updated ?? null;
  }

  delete(id: number): boolean {
    const result = this.db.delete(accounts).where(eq(accounts.id, id)).run();
    return result.changes > 0;
  }
}
