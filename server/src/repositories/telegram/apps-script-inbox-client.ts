import type { TelegramUpdate } from '../ports/telegram-client.js';
import type { TelegramUpdateSource } from '../ports/telegram-update-source.js';

interface AppsScriptListResponse {
  ok: boolean;
  updates?: TelegramUpdate[];
  error?: string;
}

export class AppsScriptInboxClient implements TelegramUpdateSource {
  readonly mode = 'inbox' as const;
  readonly pollIntervalMs: number;

  constructor(
    private readonly inboxUrl: string,
    private readonly secret: string,
    pollIntervalMs = 5_000,
  ) {
    this.pollIntervalMs = Math.max(2_000, pollIntervalMs);
  }

  async fetchUpdates(
    _offset?: number,
    _timeoutSec?: number,
    signal?: AbortSignal,
  ): Promise<TelegramUpdate[]> {
    const url = new URL(this.inboxUrl);
    url.searchParams.set('secret', this.secret);

    const response = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal,
    });

    if (!response.ok) {
      throw new Error(`Apps Script inbox GET falhou (${response.status})`);
    }

    const data = (await response.json()) as AppsScriptListResponse;
    if (!data.ok) {
      throw new Error(`Apps Script inbox erro: ${data.error ?? 'desconhecido'}`);
    }

    return Array.isArray(data.updates) ? data.updates : [];
  }

  async acknowledge(updateIds: number[], signal?: AbortSignal): Promise<void> {
    if (updateIds.length === 0) return;

    const response = await fetch(this.inboxUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'ack',
        secret: this.secret,
        updateIds,
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(`Apps Script inbox ACK falhou (${response.status})`);
    }
  }
}
