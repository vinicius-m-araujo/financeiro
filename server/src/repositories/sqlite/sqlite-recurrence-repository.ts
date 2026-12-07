import { and, asc, eq } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { recurringRules, recurringSkips } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import type { RecurringRuleRecord } from '../../domain/types.js';
import type {
  CreateRecurrenceInput,
  RecurrenceRepository,
  UpdateRecurrenceInput,
} from '../ports/recurrence-repository.js';

export class SqliteRecurrenceRepository implements RecurrenceRepository {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  list(): RecurringRuleRecord[] {
    return this.db.select().from(recurringRules).orderBy(asc(recurringRules.description)).all();
  }

  findById(id: number): RecurringRuleRecord | null {
    return this.db.select().from(recurringRules).where(eq(recurringRules.id, id)).get() ?? null;
  }

  create(input: CreateRecurrenceInput): RecurringRuleRecord {
    return this.db.insert(recurringRules).values(input).returning().get();
  }

  update(id: number, input: UpdateRecurrenceInput): RecurringRuleRecord | null {
    const updated = this.db
      .update(recurringRules)
      .set(input)
      .where(eq(recurringRules.id, id))
      .returning()
      .get();
    return updated ?? null;
  }

  delete(id: number): boolean {
    const result = this.db.delete(recurringRules).where(eq(recurringRules.id, id)).run();
    return result.changes > 0;
  }

  listSkippedRuleIdsForMonth(month: string): number[] {
    return this.db
      .select({ recurringRuleId: recurringSkips.recurringRuleId })
      .from(recurringSkips)
      .where(eq(recurringSkips.competenceMonth, month))
      .all()
      .map((row) => row.recurringRuleId);
  }

  markSkipped(ruleId: number, month: string): void {
    const exists = this.db
      .select({ id: recurringSkips.id })
      .from(recurringSkips)
      .where(
        and(
          eq(recurringSkips.recurringRuleId, ruleId),
          eq(recurringSkips.competenceMonth, month),
        ),
      )
      .get();
    if (!exists) {
      this.db
        .insert(recurringSkips)
        .values({ recurringRuleId: ruleId, competenceMonth: month })
        .run();
    }
  }
}
