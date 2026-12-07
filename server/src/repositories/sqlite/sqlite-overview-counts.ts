import { count } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { creditCards, purchasePlans } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import type { OverviewMetricsReader } from '../ports/overview-metrics-reader.js';

export class SqliteOverviewMetricsReader implements OverviewMetricsReader {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  countCreditCards(): number {
    return this.db.select({ total: count() }).from(creditCards).get()?.total ?? 0;
  }

  countPurchasePlans(): number {
    return this.db.select({ total: count() }).from(purchasePlans).get()?.total ?? 0;
  }
}
