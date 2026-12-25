export interface TelegramInlineKeyboardButton {
  text: string;
  callback_data: string;
}

export interface TelegramInlineKeyboardMarkup {
  inline_keyboard: TelegramInlineKeyboardButton[][];
}

export interface TelegramMessage {
  message_id: number;
  chat: {
    id: number;
  };
  date?: number;
  text?: string;
}

export interface TelegramCallbackQuery {
  id: string;
  data?: string;
  message?: TelegramMessage;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface SendMessageOptions {
  replyMarkup?: TelegramInlineKeyboardMarkup;
  replyToMessageId?: number;
}

export interface TelegramBotClient {
  getUpdates(offset?: number, timeoutSec?: number, signal?: AbortSignal): Promise<TelegramUpdate[]>;
  sendMessage(
    chatId: string,
    text: string,
    options?: SendMessageOptions,
  ): Promise<{ messageId: number }>;
  answerCallbackQuery(callbackQueryId: string, text?: string): Promise<void>;
  editMessageText(
    chatId: string,
    messageId: number,
    text: string,
    options?: SendMessageOptions,
  ): Promise<void>;
}
