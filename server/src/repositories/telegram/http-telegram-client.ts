import type {
  SendMessageOptions,
  TelegramBotClient,
  TelegramUpdate,
} from '../ports/telegram-client.js';

interface TelegramApiResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
}

export class HttpTelegramBotClient implements TelegramBotClient {
  private readonly baseUrl: string;

  constructor(token: string) {
    this.baseUrl = `https://api.telegram.org/bot${token}`;
  }

  private async request<T>(
    method: string,
    body: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });

    const data = (await response.json()) as TelegramApiResponse<T>;
    if (!response.ok || !data.ok) {
      throw new Error(
        `Telegram API ${method} falhou (${response.status}): ${data.description ?? 'erro desconhecido'}`,
      );
    }
    return data.result as T;
  }

  async getUpdates(
    offset?: number,
    timeoutSec = 30,
    signal?: AbortSignal,
  ): Promise<TelegramUpdate[]> {
    return this.request<TelegramUpdate[]>(
      'getUpdates',
      {
        ...(offset !== undefined ? { offset } : {}),
        timeout: timeoutSec,
        allowed_updates: ['message', 'callback_query'],
      },
      signal,
    );
  }

  async sendMessage(
    chatId: string,
    text: string,
    options?: SendMessageOptions,
  ): Promise<{ messageId: number }> {
    const result = await this.request<{ message_id: number }>('sendMessage', {
      chat_id: chatId,
      text,
      ...(options?.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
      ...(options?.replyToMessageId
        ? {
            reply_parameters: {
              message_id: options.replyToMessageId,
              allow_sending_without_reply: true,
            },
          }
        : {}),
    });
    return { messageId: result.message_id };
  }

  async answerCallbackQuery(callbackQueryId: string, text?: string): Promise<void> {
    await this.request('answerCallbackQuery', {
      callback_query_id: callbackQueryId,
      ...(text ? { text } : {}),
    });
  }

  async editMessageText(
    chatId: string,
    messageId: number,
    text: string,
    options?: SendMessageOptions,
  ): Promise<void> {
    await this.request('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text,
      ...(options?.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
    });
  }
}
