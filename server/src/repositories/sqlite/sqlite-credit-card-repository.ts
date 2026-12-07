import { asc, eq } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { creditCards } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import type { CreditCardRecord } from '../../domain/types.js';
import type {
  CreateCreditCardInput,
  CreditCardRepository,
  UpdateCreditCardInput,
} from '../ports/credit-card-repository.js';

export class SqliteCreditCardRepository implements CreditCardRepository {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  list(includeArchived = false): CreditCardRecord[] {
    if (includeArchived) {
      return this.db.select().from(creditCards).orderBy(asc(creditCards.name)).all();
    }
    return this.db
      .select()
      .from(creditCards)
      .where(eq(creditCards.isArchived, false))
      .orderBy(asc(creditCards.name))
      .all();
  }

  findById(id: number): CreditCardRecord | null {
    return this.db.select().from(creditCards).where(eq(creditCards.id, id)).get() ?? null;
  }

  create(input: CreateCreditCardInput): CreditCardRecord {
    return this.db
      .insert(creditCards)
      .values({
        name: input.name,
        closingDay: input.closingDay,
        dueDay: input.dueDay,
        limitCents: input.limitCents,
        color: input.color,
      })
      .returning()
      .get();
  }

  update(id: number, input: UpdateCreditCardInput): CreditCardRecord | null {
    const updated = this.db
      .update(creditCards)
      .set(input)
      .where(eq(creditCards.id, id))
      .returning()
      .get();
    return updated ?? null;
  }

  delete(id: number): boolean {
    const result = this.db.delete(creditCards).where(eq(creditCards.id, id)).run();
    return result.changes > 0;
  }
}
