import { apiRequest } from './client';
import type { Transaction, TransactionStatus } from './types';

export interface CsvColumnMapping {
  dateColumn: string;
  descriptionColumn: string;
  amountColumn: string;
  invertSign?: boolean;
}

export interface ParsedCsvRow {
  lineNumber: number;
  transactionDate: string;
  description: string;
  type: 'income' | 'expense';
  amountCents: number;
}

export interface CsvPreviewResponse {
  headers: string[];
  rows: ParsedCsvRow[];
  errors: Array<{ lineNumber: number; message: string }>;
}

export interface CsvImportPayload {
  csvText: string;
  mapping?: CsvColumnMapping;
  status: TransactionStatus;
  categoryId?: number | null;
  accountId?: number | null;
  creditCardId?: number | null;
  competenceMonth?: string;
}

export function previewCsvImport(
  csvText: string,
  mapping?: CsvColumnMapping,
): Promise<CsvPreviewResponse> {
  return apiRequest<CsvPreviewResponse>('/api/import-export/csv/preview', {
    method: 'POST',
    body: JSON.stringify({ csvText, mapping }),
  });
}

export function commitCsvImport(
  payload: CsvImportPayload,
): Promise<{ importedCount: number; transactions: Transaction[] }> {
  return apiRequest<{ importedCount: number; transactions: Transaction[] }>(
    '/api/import-export/csv/commit',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}
