import type { TelegramUpdate } from './telegram-client.js';

export interface TelegramUpdateSource {
  readonly mode: 'polling' | 'inbox';
  readonly pollIntervalMs?: number;
  fetchUpdates(offset?: number, timeoutSec?: number, signal?: AbortSignal): Promise<TelegramUpdate[]>;
  acknowledge?(updateIds: number[], signal?: AbortSignal): Promise<void>;
}
