import { desc, eq } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { purchasePlans } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import type { PurchasePlanRecord } from '../../domain/types.js';
import type {
  CreatePurchasePlanInput,
  PurchasePlanRepository,
  UpdatePurchasePlanInput,
} from '../ports/purchase-plan-repository.js';

export class SqlitePurchasePlanRepository implements PurchasePlanRepository {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  list(): PurchasePlanRecord[] {
    return this.db.select().from(purchasePlans).orderBy(desc(purchasePlans.id)).all();
  }

  findById(id: number): PurchasePlanRecord | null {
    return this.db.select().from(purchasePlans).where(eq(purchasePlans.id, id)).get() ?? null;
  }

  create(input: CreatePurchasePlanInput): PurchasePlanRecord {
    return this.db.insert(purchasePlans).values(input).returning().get();
  }

  update(id: number, input: UpdatePurchasePlanInput): PurchasePlanRecord | null {
    const updated = this.db
      .update(purchasePlans)
      .set(input)
      .where(eq(purchasePlans.id, id))
      .returning()
      .get();
    return updated ?? null;
  }

  delete(id: number): boolean {
    const result = this.db.delete(purchasePlans).where(eq(purchasePlans.id, id)).run();
    return result.changes > 0;
  }
}
