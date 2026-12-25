export interface TelegramStateRepository {
  getLastUpdateId(): number | null;
  setLastUpdateId(updateId: number): void;
  isMessageProcessed(chatId: string, messageId: number): boolean;
  markMessageProcessed(chatId: string, messageId: number, updateId: number): void;
}
