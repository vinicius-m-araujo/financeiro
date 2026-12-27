import { apiRequest } from './client';

export type AnnualPlanMode = 'couple' | 'individual';

export interface AnnualPlanSettings {
  mode: AnnualPlanMode;
  coupleLabel: string;
  person1Label: string;
  person2Label: string;
}

export interface TelegramSettingsResponse {
  source: 'env' | 'ui' | 'none';
  configured: boolean;
  maskedToken: string | null;
  allowedChatIds: string[];
  pollingTimeoutSec: number;
}

export interface TelegramBotIdentity {
  id: number;
  firstName: string;
  username: string | null;
}

export interface TelegramDetectedChat {
  chatId: string;
  displayName: string;
  username: string | null;
  lastMessagePreview: string | null;
}

export function fetchAnnualPlanSettings(): Promise<AnnualPlanSettings> {
  return apiRequest<AnnualPlanSettings>('/api/settings/annual-plan');
}

export function updateAnnualPlanSettings(
  payload: AnnualPlanSettings,
): Promise<AnnualPlanSettings> {
  return apiRequest<AnnualPlanSettings>('/api/settings/annual-plan', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function fetchTelegramSettings(): Promise<TelegramSettingsResponse> {
  return apiRequest<TelegramSettingsResponse>('/api/settings/telegram');
}

export function updateTelegramSettings(payload: {
  botToken?: string;
  clearToken?: boolean;
  allowedChatIds?: string[];
}): Promise<TelegramSettingsResponse> {
  return apiRequest<TelegramSettingsResponse>('/api/settings/telegram', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function testTelegramToken(botToken?: string): Promise<TelegramBotIdentity> {
  return apiRequest<TelegramBotIdentity>('/api/settings/telegram/test', {
    method: 'POST',
    body: JSON.stringify({ botToken: botToken || null }),
  });
}

export function detectTelegramChats(
  botToken?: string,
): Promise<{ items: TelegramDetectedChat[] }> {
  return apiRequest<{ items: TelegramDetectedChat[] }>('/api/settings/telegram/detect-chat', {
    method: 'POST',
    body: JSON.stringify({ botToken: botToken || null }),
  });
}
