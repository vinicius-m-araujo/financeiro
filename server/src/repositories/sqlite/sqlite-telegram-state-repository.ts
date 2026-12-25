import { and, eq } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { telegramProcessedMessages, telegramState } from '../../db/schema.js';
import type * as schema from '../../db/schema.js';
import type { TelegramStateRepository } from '../ports/telegram-state-repository.js';

const LAST_UPDATE_KEY = 'last_update_id';

export class SqliteTelegramStateRepository implements TelegramStateRepository {
  constructor(private readonly db: BetterSQLite3Database<typeof schema>) {}

  getLastUpdateId(): number | null {
    const row = this.db
      .select()
      .from(telegramState)
      .where(eq(telegramState.key, LAST_UPDATE_KEY))
      .get();
    if (!row) return null;
    const parsed = Number(row.value);
    return Number.isInteger(parsed) ? parsed : null;
  }

  setLastUpdateId(updateId: number): void {
    const now = new Date().toISOString();
    this.db
      .insert(telegramState)
      .values({ key: LAST_UPDATE_KEY, value: String(updateId), updatedAt: now })
      .onConflictDoUpdate({
        target: telegramState.key,
        set: { value: String(updateId), updatedAt: now },
      })
      .run();
  }

  isMessageProcessed(chatId: string, messageId: number): boolean {
    const row = this.db
      .select({ id: telegramProcessedMessages.id })
      .from(telegramProcessedMessages)
      .where(
        and(
          eq(telegramProcessedMessages.chatId, chatId),
          eq(telegramProcessedMessages.messageId, messageId),
        ),
      )
      .get();
    return Boolean(row);
  }

  markMessageProcessed(chatId: string, messageId: number, updateId: number): void {
    this.db
      .insert(telegramProcessedMessages)
      .values({
        chatId,
        messageId,
        updateId,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing()
      .run();
  }
}
