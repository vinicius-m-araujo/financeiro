import { assertDateKey, isValidDateKey } from './dates.js';
import { ValidationError } from './errors.js';
import { parseMoneyToCents } from './money.js';
import type {
  AccountRecord,
  CategoryRecord,
  CreditCardRecord,
  RecurrenceFrequency,
  TransactionStatus,
  TransactionType,
} from './types.js';

export interface MessageParseContext {
  todayDateKey: string;
  categories: Pick<CategoryRecord, 'id' | 'name' | 'type'>[];
  accounts: Pick<AccountRecord, 'id' | 'name' | 'isArchived'>[];
  creditCards: Pick<CreditCardRecord, 'id' | 'name' | 'isArchived'>[];
}

export interface ParsedQuickMessage {
  description: string;
  type: TransactionType;
  amountCents: number;
  transactionDate: string;
  status: TransactionStatus;
  installmentCount: number;
  recurrenceFrequency: RecurrenceFrequency | null;
  categoryId: number | null;
  accountId: number | null;
  creditCardId: number | null;
}

const INCOME_KEYWORDS = [
  'recebi',
  'salario',
  'entrada',
  'freela',
  'freelance',
  'reembolso',
  'rendimento',
  'dividendo',
  'pix recebido',
  'deposito',
  'bonus',
  '13o',
  'ferias',
];

const PENDING_KEYWORDS = ['pendente', 'previsto', 'prevista', 'a pagar', 'agendado', 'agendada'];
const PAID_KEYWORDS = ['pago', 'paga', 'quitado', 'quitada'];

const CATEGORY_KEYWORDS: ReadonlyArray<{ categoryNames: string[]; keywords: string[] }> = [
  {
    categoryNames: ['salario'],
    keywords: ['salario', 'holerite', 'pagamento mensal', 'adiantamento'],
  },
  {
    categoryNames: ['renda extra'],
    keywords: ['freela', 'freelance', 'reembolso', 'dividendo', 'rendimento', 'comissao', 'extra'],
  },
  {
    categoryNames: ['alimentacao'],
    keywords: [
      'almoco',
      'jantar',
      'janta',
      'cafe',
      'padaria',
      'mercado',
      'supermercado',
      'ifood',
      'lanche',
      'restaurante',
      'pizza',
      'hamburguer',
      'acougue',
      'hortifruti',
      'feira',
      'bebida',
      'agua mineral',
    ],
  },
  {
    categoryNames: ['transporte'],
    keywords: [
      'uber',
      '99',
      '99pop',
      'taxi',
      'gasolina',
      'etanol',
      'combustivel',
      'onibus',
      'metro',
      'passagem',
      'estacionamento',
      'pedagio',
      'oficina',
      'mecanico',
      'ipva',
    ],
  },
  {
    categoryNames: ['saude'],
    keywords: [
      'farmacia',
      'remedio',
      'medicamento',
      'medico',
      'consulta',
      'dentista',
      'exame',
      'hospital',
      'academia',
      'plano de saude',
      'terapia',
      'psicologo',
    ],
  },
  {
    categoryNames: ['assinaturas'],
    keywords: [
      'netflix',
      'spotify',
      'prime',
      'amazon prime',
      'disney',
      'hbo',
      'max',
      'youtube',
      'icloud',
      'chatgpt',
      'assinatura',
      'mensalidade',
    ],
  },
  {
    categoryNames: ['moradia'],
    keywords: [
      'aluguel',
      'condominio',
      'iptu',
      'luz',
      'energia',
      'agua',
      'gas',
      'internet',
      'wifi',
      'faxina',
      'casa',
    ],
  },
  {
    categoryNames: ['lazer'],
    keywords: ['cinema', 'show', 'bar', 'cerveja', 'festa', 'viagem', 'hotel', 'ingresso', 'jogo', 'game'],
  },
  {
    categoryNames: ['compras'],
    keywords: [
      'compra',
      'roupa',
      'tenis',
      'sapato',
      'notebook',
      'celular',
      'iphone',
      'monitor',
      'amazon',
      'mercado livre',
      'shopee',
      'magazine',
      'presente',
      'movel',
    ],
  },
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholeTerm(normalizedText: string, normalizedTerm: string): boolean {
  if (!normalizedTerm) return false;
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(normalizedTerm)}(?:$|[^a-z0-9])`, 'i');
  return pattern.test(normalizedText);
}

function shiftDateDays(dateKey: string, deltaDays: number): string {
  assertDateKey(dateKey, 'todayDateKey');
  const [year, month, day] = dateKey.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const nextYear = utc.getUTCFullYear();
  const nextMonth = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const nextDay = String(utc.getUTCDate()).padStart(2, '0');
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

function removeFirstMatch(text: string, match: string): string {
  const index = text.indexOf(match);
  if (index === -1) return text;
  return `${text.slice(0, index)} ${text.slice(index + match.length)}`;
}

function removeNormalizedTerm(text: string, normalizedTerm: string): string {
  const words = text.split(/\s+/).filter(Boolean);
  const termWords = normalizedTerm.split(/\s+/).filter(Boolean);
  if (termWords.length === 0) return text;

  for (let i = 0; i <= words.length - termWords.length; i += 1) {
    const sliceNorm = normalizeText(
      words
        .slice(i, i + termWords.length)
        .join(' ')
        .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''),
    );
    if (sliceNorm === normalizedTerm) {
      return [...words.slice(0, i), ...words.slice(i + termWords.length)].join(' ');
    }
  }
  return text;
}

function extractDate(
  text: string,
  todayDateKey: string,
): { transactionDate: string; remainingText: string } {
  const normalized = normalizeText(text);

  if (containsWholeTerm(normalized, 'ontem')) {
    return {
      transactionDate: shiftDateDays(todayDateKey, -1),
      remainingText: removeNormalizedTerm(text, 'ontem'),
    };
  }

  if (containsWholeTerm(normalized, 'hoje')) {
    return {
      transactionDate: todayDateKey,
      remainingText: removeNormalizedTerm(text, 'hoje'),
    };
  }

  const fullDateMatch = text.match(/(?:^|\s)(\d{1,2})\/(\d{1,2})\/(\d{4})(?=\s|$)/);
  if (fullDateMatch) {
    const day = fullDateMatch[1].padStart(2, '0');
    const month = fullDateMatch[2].padStart(2, '0');
    const year = fullDateMatch[3];
    const candidate = `${year}-${month}-${day}`;
    if (isValidDateKey(candidate)) {
      return {
        transactionDate: candidate,
        remainingText: removeFirstMatch(text, fullDateMatch[0].trim()),
      };
    }
  }

  const shortDateMatch = text.match(/(?:^|\s)(\d{1,2})\/(\d{1,2})(?=\s|$)/);
  if (shortDateMatch) {
    const day = shortDateMatch[1].padStart(2, '0');
    const month = shortDateMatch[2].padStart(2, '0');
    const year = todayDateKey.slice(0, 4);
    const candidate = `${year}-${month}-${day}`;
    if (isValidDateKey(candidate)) {
      return {
        transactionDate: candidate,
        remainingText: removeFirstMatch(text, shortDateMatch[0].trim()),
      };
    }
  }

  return { transactionDate: todayDateKey, remainingText: text };
}

function extractRecurrence(text: string): {
  frequency: RecurrenceFrequency | null;
  remainingText: string;
} {
  const cleanedYearlyTag = text.replace(/#anual\b/gi, '');
  if (cleanedYearlyTag !== text) {
    return { frequency: 'yearly', remainingText: cleanedYearlyTag };
  }
  const cleanedMonthlyTag = text
    .replace(/#recorrente\b/gi, '')
    .replace(/#mensal\b/gi, '')
    .replace(/#fixo\b/gi, '')
    .replace(/#fixa\b/gi, '');
  if (cleanedMonthlyTag !== text) {
    return { frequency: 'monthly', remainingText: cleanedMonthlyTag };
  }

  const normalized = normalizeText(text);
  for (const term of ['todo ano', 'anual', 'anualmente']) {
    if (containsWholeTerm(normalized, term)) {
      return { frequency: 'yearly', remainingText: removeNormalizedTerm(text, term) };
    }
  }
  for (const term of ['todo mes', 'mensal', 'mensalmente', 'recorrente', 'fixo', 'fixa']) {
    if (containsWholeTerm(normalized, term)) {
      return { frequency: 'monthly', remainingText: removeNormalizedTerm(text, term) };
    }
  }

  return { frequency: null, remainingText: text };
}

function extractInstallments(text: string): { installmentCount: number; remainingText: string } {
  const match = text.match(/(?:^|\s)(\d{1,3})x(?=\s|$)/i);
  if (!match) {
    return { installmentCount: 1, remainingText: text };
  }

  const count = Number(match[1]);
  if (!Number.isInteger(count) || count < 1 || count > 120) {
    throw new ValidationError('O número de parcelas deve estar entre 1 e 120.');
  }

  return {
    installmentCount: count,
    remainingText: removeFirstMatch(text, match[0].trim()),
  };
}

function extractStatus(text: string): { status: TransactionStatus | null; remainingText: string } {
  const cleanedPendingTag = text.replace(/#pendente\b/gi, '').replace(/#previsto\b/gi, '');
  if (cleanedPendingTag !== text) {
    return { status: 'pending', remainingText: cleanedPendingTag };
  }

  const cleanedPaidTag = text.replace(/#pago\b/gi, '').replace(/#paga\b/gi, '');
  if (cleanedPaidTag !== text) {
    return { status: 'paid', remainingText: cleanedPaidTag };
  }

  const normalized = normalizeText(text);
  for (const keyword of PENDING_KEYWORDS) {
    if (containsWholeTerm(normalized, keyword)) {
      return { status: 'pending', remainingText: removeNormalizedTerm(text, keyword) };
    }
  }

  for (const keyword of PAID_KEYWORDS) {
    if (containsWholeTerm(normalized, keyword)) {
      return { status: 'paid', remainingText: removeNormalizedTerm(text, keyword) };
    }
  }

  return { status: null, remainingText: text };
}

function extractAmount(text: string): {
  amountCents: number;
  hasExplicitPlus: boolean;
  remainingText: string;
} {
  const regex = /(?:R\$\s*)?([+-])?\s*(\d{1,3}(?:\.\d{3})+,\d{1,2}|\d+[,.]\d{1,2}|\d+)(?![a-zA-Z0-9])/gi;
  const candidates: Array<{ full: string; sign: string; numeric: string }> = [];

  for (const match of text.matchAll(regex)) {
    const full = match[0];
    const sign = match[1] ?? '';
    const numeric = match[2];
    const index = match.index ?? 0;

    // Ignora números imediatamente colados em barra de data (caso sobre algo)
    const prevChar = index > 0 ? text[index - 1] : '';
    const nextChar = text[index + full.length] ?? '';
    if (prevChar === '/' || nextChar === '/') continue;

    candidates.push({ full, sign, numeric });
  }

  if (candidates.length === 0) {
    throw new ValidationError(
      'Não encontrei um valor na mensagem. Exemplo: "almoço 35,90" ou "uber 24,50 nubank".',
    );
  }

  // Prefere token com "R$" ou casas decimais; caso contrário, usa o último número da frase
  const preferred =
    candidates.find((c) => /R\$/i.test(c.full)) ??
    [...candidates].reverse().find((c) => /[,.]/.test(c.numeric)) ??
    candidates[candidates.length - 1];

  const amountCents = Math.abs(parseMoneyToCents(preferred.numeric));
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new ValidationError('O valor informado deve ser maior que zero.');
  }

  return {
    amountCents,
    hasExplicitPlus: preferred.sign === '+',
    remainingText: removeFirstMatch(text, preferred.full),
  };
}

function detectType(originalNormalized: string, hasExplicitPlus: boolean): TransactionType {
  if (hasExplicitPlus) return 'income';
  return INCOME_KEYWORDS.some((keyword) => containsWholeTerm(originalNormalized, keyword))
    ? 'income'
    : 'expense';
}

function findEntityMatch<T extends { id: number; name: string; isArchived: boolean }>(
  text: string,
  entities: T[],
): { entity: T | null; remainingText: string } {
  const active = entities
    .filter((item) => !item.isArchived)
    .sort((a, b) => b.name.length - a.name.length);
  const normalized = normalizeText(text);

  for (const entity of active) {
    const normName = normalizeText(entity.name);
    if (normName && containsWholeTerm(normalized, normName)) {
      return {
        entity,
        remainingText: removeNormalizedTerm(text, normName),
      };
    }
  }

  return { entity: null, remainingText: text };
}

function detectCategoryId(
  normalizedText: string,
  type: TransactionType,
  categories: Pick<CategoryRecord, 'id' | 'name' | 'type'>[],
): number | null {
  const compatible = categories.filter((cat) => cat.type === 'both' || cat.type === type);
  const sorted = [...compatible].sort((a, b) => b.name.length - a.name.length);

  for (const category of sorted) {
    const normName = normalizeText(category.name);
    if (normName && normName !== 'outros' && containsWholeTerm(normalizedText, normName)) {
      return category.id;
    }
  }

  for (const entry of CATEGORY_KEYWORDS) {
    const matchedKeyword = entry.keywords.some((kw) => containsWholeTerm(normalizedText, kw));
    if (!matchedKeyword) continue;

    const category = compatible.find((cat) => entry.categoryNames.includes(normalizeText(cat.name)));
    if (category) return category.id;
  }

  return null;
}

function cleanDescription(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/\b(?:no|na|do|da|em|cartao|cartão|conta|pelo|pela)\s*$/gi, '')
    .replace(/^\s*(?:no|na|do|da|em|cartao|cartão|conta|pelo|pela)\b/gi, '')
    .replace(/\s+(?:no|na|cartao|cartão|conta)\s+/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[-–—,.:;]+|[-–—,.:;]+$/g, '')
    .trim();

  const finalText = cleaned || fallback;
  return finalText.charAt(0).toUpperCase() + finalText.slice(1);
}

/**
 * Interpreta mensagens curtas em português (ex.: "almoço 35,90 nubank")
 * em um lançamento pronto para persistência, sem chamadas externas.
 */
export function parseQuickMessage(rawText: string, context: MessageParseContext): ParsedQuickMessage {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new ValidationError('Envie uma mensagem com descrição e valor. Ex.: "almoço 35,90".');
  }

  assertDateKey(context.todayDateKey, 'todayDateKey');
  const originalNormalized = normalizeText(trimmed);

  const dateStep = extractDate(trimmed, context.todayDateKey);
  const recurrenceStep = extractRecurrence(dateStep.remainingText);
  const installmentStep = extractInstallments(recurrenceStep.remainingText);
  const statusStep = extractStatus(installmentStep.remainingText);
  const amountStep = extractAmount(statusStep.remainingText);

  const type = detectType(originalNormalized, amountStep.hasExplicitPlus);
  const cardMatch = findEntityMatch(amountStep.remainingText, context.creditCards);
  const accountMatch = cardMatch.entity
    ? { entity: null, remainingText: cardMatch.remainingText }
    : findEntityMatch(cardMatch.remainingText, context.accounts);

  const descriptionSource = accountMatch.remainingText.replace(/\b(?:recebi|paguei|gastei|comprei)\b/gi, '');
  const description = cleanDescription(
    descriptionSource,
    type === 'income' ? 'Entrada via Telegram' : 'Gasto via Telegram',
  );

  const categoryId = detectCategoryId(originalNormalized, type, context.categories);

  const status: TransactionStatus =
    statusStep.status ?? (type === 'expense' ? 'pending' : 'paid');

  return {
    description,
    type,
    amountCents: amountStep.amountCents,
    transactionDate: dateStep.transactionDate,
    status,
    installmentCount: installmentStep.installmentCount,
    recurrenceFrequency: installmentStep.installmentCount > 1 ? null : recurrenceStep.frequency,
    categoryId,
    accountId: accountMatch.entity?.id ?? null,
    creditCardId: cardMatch.entity?.id ?? null,
  };
}
