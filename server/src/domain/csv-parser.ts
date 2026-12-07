import { isValidDateKey } from './dates.js';
import { ValidationError } from './errors.js';
import { parseMoneyToCents } from './money.js';
import type { CategoryRecord, TransactionRecord, TransactionType } from './types.js';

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
  type: TransactionType;
  amountCents: number;
}

export interface CsvParseResult {
  headers: string[];
  rows: ParsedCsvRow[];
  errors: Array<{ lineNumber: number; message: string }>;
}

export interface CsvStatementParser {
  readonly id: string;
  readonly label: string;
  parse(csvText: string, mapping?: CsvColumnMapping): CsvParseResult;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function detectDelimiter(headerLine: string): string {
  const semicolons = (headerLine.match(/;/g) ?? []).length;
  const commas = (headerLine.match(/,/g) ?? []).length;
  return semicolons >= commas ? ';' : ',';
}

function normalizeHeader(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function parseFlexibleDate(raw: string): string {
  const value = raw.trim();
  if (isValidDateKey(value)) {
    return value;
  }

  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (brMatch) {
    const iso = `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
    if (isValidDateKey(iso)) {
      return iso;
    }
  }

  throw new ValidationError(`Data inválida no CSV: "${raw}". Use YYYY-MM-DD ou DD/MM/YYYY.`);
}

function findColumnIndex(headers: string[], explicitName: string | undefined, candidates: string[]): number {
  const normalized = headers.map(normalizeHeader);
  if (explicitName) {
    const target = normalizeHeader(explicitName);
    const idx = normalized.indexOf(target);
    if (idx !== -1) return idx;
    throw new ValidationError(`Coluna "${explicitName}" não encontrada no cabeçalho do CSV.`);
  }

  for (const candidate of candidates) {
    const idx = normalized.findIndex((h) => h === candidate || h.includes(candidate));
    if (idx !== -1) return idx;
  }
  return -1;
}

export class GenericBrazilianCsvParser implements CsvStatementParser {
  readonly id = 'generic-br';
  readonly label = 'CSV Genérico (BR / Bancos)';

  parse(csvText: string, mapping?: CsvColumnMapping): CsvParseResult {
    const cleanText = csvText.replace(/^\uFEFF/, '').trim();
    if (!cleanText) {
      throw new ValidationError('O arquivo CSV está vazio.');
    }

    const lines = cleanText.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (lines.length < 2) {
      throw new ValidationError('O CSV precisa conter cabeçalho e ao menos uma linha de dados.');
    }

    const delimiter = detectDelimiter(lines[0]);
    const headers = splitCsvLine(lines[0], delimiter);

    const dateIdx = findColumnIndex(headers, mapping?.dateColumn, ['data', 'date', 'dt']);
    const descIdx = findColumnIndex(headers, mapping?.descriptionColumn, [
      'descricao',
      'historico',
      'titulo',
      'title',
      'estabelecimento',
      'description',
      'memo',
    ]);
    const amountIdx = findColumnIndex(headers, mapping?.amountColumn, [
      'valor',
      'amount',
      'quantia',
      'value',
    ]);

    if (dateIdx === -1 || descIdx === -1 || amountIdx === -1) {
      throw new ValidationError(
        'Não foi possível identificar automaticamente as colunas de Data, Descrição e Valor. Informe o mapeamento manual.',
      );
    }

    const rows: ParsedCsvRow[] = [];
    const errors: Array<{ lineNumber: number; message: string }> = [];

    for (let i = 1; i < lines.length; i += 1) {
      const lineNumber = i + 1;
      const cells = splitCsvLine(lines[i], delimiter);
      try {
        const transactionDate = parseFlexibleDate(cells[dateIdx] ?? '');
        const description = (cells[descIdx] ?? '').trim();
        if (!description) {
          throw new ValidationError('Descrição vazia.');
        }

        let signedCents = parseMoneyToCents(cells[amountIdx] ?? '');
        if (mapping?.invertSign) {
          signedCents = -signedCents;
        }
        if (signedCents === 0) {
          throw new ValidationError('Valor igual a zero.');
        }

        const type: TransactionType = signedCents > 0 ? 'income' : 'expense';
        rows.push({
          lineNumber,
          transactionDate,
          description,
          type,
          amountCents: Math.abs(signedCents),
        });
      } catch (err) {
        errors.push({
          lineNumber,
          message: err instanceof Error ? err.message : 'Linha inválida.',
        });
      }
    }

    return { headers, rows, errors };
  }
}

export function serializeTransactionsToCsv(
  items: readonly TransactionRecord[],
  categories: readonly CategoryRecord[],
): string {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const header = 'Data;Competencia;Descricao;Tipo;Status;Valor;Categoria';
  const lines = items.map((item) => {
    const typeLabel = item.type === 'income' ? 'Entrada' : 'Saida';
    const statusLabel = item.status === 'paid' ? 'Pago' : 'Pendente';
    const amountStr = (item.amountCents / 100).toFixed(2).replace('.', ',');
    const categoryName = item.categoryId ? (categoryMap.get(item.categoryId) ?? '') : '';
    const safeDesc = `"${item.description.replace(/"/g, '""')}"`;
    return [
      item.transactionDate,
      item.competenceMonth,
      safeDesc,
      typeLabel,
      statusLabel,
      amountStr,
      categoryName,
    ].join(';');
  });

  return `\uFEFF${[header, ...lines].join('\n')}\n`;
}

export function generateCsvTemplate(): string {
  const lines = [
    'Data;Descricao;Valor',
    '05/12/2026;Salario mensal;5.000,00',
    '07/12/2026;Supermercado;-320,50',
    '10/12/2026;Internet fibra;-119,90',
    '15/12/2026;Restaurante;-85,00',
  ];
  return `\uFEFF${lines.join('\n')}\n`;
}
