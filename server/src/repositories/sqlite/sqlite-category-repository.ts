import { asc, count, eq } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { categories } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import type { CategoryRecord } from '../../domain/types.js';
import type {
  CategoryRepository,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../ports/category-repository.js';

export class SqliteCategoryRepository implements CategoryRepository {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  list(): CategoryRecord[] {
    return this.db.select().from(categories).orderBy(asc(categories.name)).all();
  }

  findById(id: number): CategoryRecord | null {
    return this.db.select().from(categories).where(eq(categories.id, id)).get() ?? null;
  }

  count(): number {
    const row = this.db.select({ total: count() }).from(categories).get();
    return row?.total ?? 0;
  }

  create(input: CreateCategoryInput): CategoryRecord {
    return this.db
      .insert(categories)
      .values({
        name: input.name,
        type: input.type,
        color: input.color,
        isDefault: false,
      })
      .returning()
      .get();
  }

  update(id: number, input: UpdateCategoryInput): CategoryRecord | null {
    const updated = this.db
      .update(categories)
      .set(input)
      .where(eq(categories.id, id))
      .returning()
      .get();
    return updated ?? null;
  }

  delete(id: number): boolean {
    const result = this.db.delete(categories).where(eq(categories.id, id)).run();
    return result.changes > 0;
  }
}
