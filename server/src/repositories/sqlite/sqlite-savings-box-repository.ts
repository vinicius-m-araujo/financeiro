import { asc, desc, eq } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { savingsBoxMovements, savingsBoxes } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import type { SavingsBoxMovementRecord, SavingsBoxRecord } from '../../domain/types.js';
import type {
  CreateSavingsBoxInput,
  CreateSavingsMovementInput,
  SavingsBoxRepository,
  UpdateSavingsBoxInput,
} from '../ports/savings-box-repository.js';

export class SqliteSavingsBoxRepository implements SavingsBoxRepository {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  list(includeArchived = false): SavingsBoxRecord[] {
    if (includeArchived) {
      return this.db.select().from(savingsBoxes).orderBy(asc(savingsBoxes.name)).all();
    }
    return this.db
      .select()
      .from(savingsBoxes)
      .where(eq(savingsBoxes.isArchived, false))
      .orderBy(asc(savingsBoxes.name))
      .all();
  }

  findById(id: number): SavingsBoxRecord | null {
    return this.db.select().from(savingsBoxes).where(eq(savingsBoxes.id, id)).get() ?? null;
  }

  listMovements(boxId: number): SavingsBoxMovementRecord[] {
    return this.db
      .select()
      .from(savingsBoxMovements)
      .where(eq(savingsBoxMovements.boxId, boxId))
      .orderBy(desc(savingsBoxMovements.movementDate), desc(savingsBoxMovements.id))
      .all();
  }

  create(
    input: CreateSavingsBoxInput,
    initialMovement?: CreateSavingsMovementInput,
  ): SavingsBoxRecord {
    return this.db.transaction((tx) => {
      const box = tx.insert(savingsBoxes).values(input).returning().get();
      if (initialMovement) {
        tx.insert(savingsBoxMovements)
          .values({
            boxId: box.id,
            ...initialMovement,
          })
          .run();
      }
      return box;
    });
  }

  update(id: number, input: UpdateSavingsBoxInput): SavingsBoxRecord | null {
    const updated = this.db
      .update(savingsBoxes)
      .set(input)
      .where(eq(savingsBoxes.id, id))
      .returning()
      .get();
    return updated ?? null;
  }

  recordMovementAtomic(
    boxId: number,
    movementInput: CreateSavingsMovementInput,
    nextBalanceCents: number,
  ): { box: SavingsBoxRecord; movement: SavingsBoxMovementRecord } {
    return this.db.transaction((tx) => {
      const movement = tx
        .insert(savingsBoxMovements)
        .values({
          boxId,
          ...movementInput,
        })
        .returning()
        .get();

      const box = tx
        .update(savingsBoxes)
        .set({ currentAmountCents: nextBalanceCents })
        .where(eq(savingsBoxes.id, boxId))
        .returning()
        .get();

      return { box, movement };
    });
  }

  delete(id: number): boolean {
    const result = this.db.delete(savingsBoxes).where(eq(savingsBoxes.id, id)).run();
    return result.changes > 0;
  }
}
