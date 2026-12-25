import type { Clock } from '../domain/clock.js';
import { calculateInvoiceMonth } from '../domain/credit-card.js';
import { addMonths, monthKeyFromDate } from '../domain/dates.js';
import { DomainError } from '../domain/errors.js';
import { parseQuickMessage } from '../domain/message-parser.js';
import type {
  CategoryRecord,
  TransactionRecord,
} from '../domain/types.js';
import type { AccountReader } from '../repositories/ports/account-repository.js';
import type { CategoryReader } from '../repositories/ports/category-repository.js';
import type { CreditCardReader } from '../repositories/ports/credit-card-repository.js';
import type {
  TelegramBotClient,
  TelegramCallbackQuery,
  TelegramInlineKeyboardButton,
  TelegramInlineKeyboardMarkup,
  TelegramMessage,
  TelegramUpdate,
} from '../repositories/ports/telegram-client.js';
import type { TelegramStateRepository } from '../repositories/ports/telegram-state-repository.js';
import type { TelegramUpdateSource } from '../repositories/ports/telegram-update-source.js';
import type { InstallmentService } from './installment-service.js';
import type { OverviewService } from './overview-service.js';
import type { RecurrenceService } from './recurrence-service.js';
import type { TransactionService } from './transaction-service.js';

type LastAction =
  | { kind: 'tx'; id: number; description: string }
  | { kind: 'group'; id: number; description: string }
  | { kind: 'rec'; id: number; description: string };

function formatCentsBrl(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const reais = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  const reaisFormatted = reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}R$ ${reaisFormatted},${frac}`;
}

function formatDateBr(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  return `${day}/${month}/${year}`;
}

function dateKeyFromUnixSeconds(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export interface TelegramBotConfig {
  allowedChatIds: string[];
  pollingTimeoutSec?: number;
  stateRepo?: TelegramStateRepository;
  updateSource?: TelegramUpdateSource;
  recurrenceService?: RecurrenceService;
}

export class TelegramBotService {
  private readonly allowedChatIds: Set<string>;
  private readonly pollingTimeoutSec: number;
  private readonly stateRepo?: TelegramStateRepository;
  private readonly updateSource: TelegramUpdateSource;
  private readonly recurrenceService?: RecurrenceService;
  private readonly lastActionByChat = new Map<string, LastAction>();
  private abortController: AbortController | null = null;
  private loopPromise: Promise<void> | null = null;
  private nextOffset: number | undefined;

  constructor(
    private readonly client: TelegramBotClient,
    private readonly transactionService: TransactionService,
    private readonly installmentService: InstallmentService,
    private readonly overviewService: OverviewService,
    private readonly categoryReader: CategoryReader,
    private readonly accountReader: AccountReader,
    private readonly creditCardReader: CreditCardReader,
    private readonly clock: Clock,
    config: TelegramBotConfig,
  ) {
    this.allowedChatIds = new Set(config.allowedChatIds.map((id) => id.trim()).filter(Boolean));
    this.pollingTimeoutSec = config.pollingTimeoutSec ?? 30;
    this.stateRepo = config.stateRepo;
    this.recurrenceService = config.recurrenceService;
    this.updateSource = config.updateSource ?? {
      mode: 'polling',
      fetchUpdates: (offset, timeoutSec, signal) => this.client.getUpdates(offset, timeoutSec, signal),
    };
    const persistedUpdateId = this.stateRepo?.getLastUpdateId() ?? null;
    if (persistedUpdateId !== null) {
      this.nextOffset = persistedUpdateId + 1;
    }
  }

  start(): void {
    if (this.loopPromise) return;
    this.abortController = new AbortController();
    this.loopPromise = this.pollLoop(this.abortController.signal);
    const modeLabel =
      this.updateSource.mode === 'inbox' ? 'fila Google Apps Script' : 'long polling direto';
    console.log(
      this.allowedChatIds.size > 0
        ? `Bot do Telegram iniciado (${modeLabel} ativo para ${this.allowedChatIds.size} chat(s) autorizado(s)).`
        : `Bot do Telegram iniciado (${modeLabel}) sem TELEGRAM_ALLOWED_CHAT_IDS. Envie /start ao bot para descobrir seu chat_id.`,
    );
  }

  async stop(): Promise<void> {
    if (!this.abortController || !this.loopPromise) return;
    this.abortController.abort();
    await this.loopPromise;
    this.abortController = null;
    this.loopPromise = null;
  }

  private async pollLoop(signal: AbortSignal): Promise<void> {
    let backoffMs = 3_000;

    while (!signal.aborted) {
      try {
        const updates = await this.updateSource.fetchUpdates(
          this.nextOffset,
          this.pollingTimeoutSec,
          signal,
        );
        backoffMs = 3_000;

        const processedIds: number[] = [];
        for (const update of updates) {
          this.nextOffset = update.update_id + 1;
          try {
            await this.handleUpdate(update);
          } catch (err) {
            console.error(`Erro ao processar update ${update.update_id} do Telegram:`, err);
          } finally {
            this.stateRepo?.setLastUpdateId(update.update_id);
            processedIds.push(update.update_id);
          }
        }

        if (processedIds.length > 0 && this.updateSource.acknowledge) {
          await this.updateSource.acknowledge(processedIds, signal);
        }

        if (this.updateSource.pollIntervalMs && !signal.aborted) {
          await delay(this.updateSource.pollIntervalMs, signal);
        }
      } catch (err) {
        if (signal.aborted) break;
        console.error('Erro ao buscar updates do Telegram:', err);
        await delay(backoffMs, signal);
        backoffMs = Math.min(30_000, backoffMs * 2);
      }
    }
  }

  async handleUpdate(update: TelegramUpdate): Promise<void> {
    if (update.callback_query) {
      await this.handleCallbackQuery(update.callback_query);
      return;
    }

    if (update.message?.text) {
      await this.handleMessage(update.message, update.update_id);
    }
  }

  private async handleMessage(message: TelegramMessage, updateId: number): Promise<void> {
    const chatId = String(message.chat.id);
    const text = (message.text ?? '').trim();
    if (!text) return;

    if (this.stateRepo?.isMessageProcessed(chatId, message.message_id)) {
      return;
    }

    if (this.allowedChatIds.size === 0) {
      await this.client.sendMessage(
        chatId,
        [
          'Bot conectado, mas nenhum chat está autorizado ainda.',
          '',
          `Seu chat_id é: ${chatId}`,
          '',
          'Adicione essa variável no seu .env e reinicie o servidor:',
          `TELEGRAM_ALLOWED_CHAT_IDS=${chatId}`,
        ].join('\n'),
        { replyToMessageId: message.message_id },
      );
      this.stateRepo?.markMessageProcessed(chatId, message.message_id, updateId);
      return;
    }

    if (!this.allowedChatIds.has(chatId)) {
      console.warn(`Mensagem ignorada de chat_id não autorizado no Telegram: ${chatId}`);
      return;
    }

    const command = text.split(/\s+/)[0].toLowerCase().replace(/@\w+$/, '');

    if (command === '/start' || command === '/ajuda' || command === '/help') {
      await this.client.sendMessage(chatId, this.buildHelpText(), {
        replyToMessageId: message.message_id,
      });
      this.stateRepo?.markMessageProcessed(chatId, message.message_id, updateId);
      return;
    }

    if (command === '/resumo') {
      await this.handleSummaryCommand(chatId, message.message_id);
      this.stateRepo?.markMessageProcessed(chatId, message.message_id, updateId);
      return;
    }

    if (command === '/desfazer' || command === '/undo') {
      await this.handleUndoCommand(chatId, message.message_id);
      this.stateRepo?.markMessageProcessed(chatId, message.message_id, updateId);
      return;
    }

    await this.handleQuickTransaction(chatId, text, message, updateId);
  }

  private async handleCallbackQuery(query: TelegramCallbackQuery): Promise<void> {
    const chatId = query.message ? String(query.message.chat.id) : '';
    if (!chatId || !this.allowedChatIds.has(chatId)) {
      await this.client.answerCallbackQuery(query.id, 'Não autorizado.');
      return;
    }

    const data = query.data ?? '';
    const undoMatch = data.match(/^undo:(tx|group|rec):(\d+)$/);
    if (undoMatch) {
      await this.handleUndoCallback(
        query,
        chatId,
        undoMatch[1] as 'tx' | 'group' | 'rec',
        Number(undoMatch[2]),
      );
      return;
    }

    const statusMatch = data.match(/^status:tx:(\d+):(paid|pending)$/);
    if (statusMatch) {
      await this.handleStatusCallback(query, chatId, Number(statusMatch[1]), statusMatch[2] as 'paid' | 'pending');
      return;
    }

    const monthMatch = data.match(/^month:tx:(\d+):(\d{4}-\d{2})$/);
    if (monthMatch) {
      await this.handleMonthCallback(query, chatId, Number(monthMatch[1]), monthMatch[2]);
      return;
    }

    const categoryMatch = data.match(/^cat:tx:(\d+):(\d+)$/);
    if (categoryMatch) {
      await this.handleCategoryCallback(query, chatId, Number(categoryMatch[1]), Number(categoryMatch[2]));
      return;
    }

    await this.client.answerCallbackQuery(query.id);
  }

  private async handleUndoCallback(
    query: TelegramCallbackQuery,
    chatId: string,
    kind: 'tx' | 'group' | 'rec',
    id: number,
  ): Promise<void> {
    try {
      this.performUndo(kind, id);
      const last = this.lastActionByChat.get(chatId);
      if (last && last.kind === kind && last.id === id) {
        this.lastActionByChat.delete(chatId);
      }

      await this.client.answerCallbackQuery(query.id, 'Lançamento desfeito!');
      if (query.message) {
        await this.client.editMessageText(
          chatId,
          query.message.message_id,
          '↩️ Lançamento desfeito com sucesso.',
        );
      }
    } catch (err) {
      const msg = err instanceof DomainError ? err.message : 'Não foi possível desfazer este lançamento.';
      await this.client.answerCallbackQuery(query.id, msg);
    }
  }

  private async handleStatusCallback(
    query: TelegramCallbackQuery,
    chatId: string,
    txId: number,
    status: 'paid' | 'pending',
  ): Promise<void> {
    try {
      const updated = this.transactionService.updateStatus(txId, status);
      const label = status === 'paid' ? 'Pago' : 'Pendente';
      await this.client.answerCallbackQuery(query.id, `Status: ${label}`);
      if (query.message) {
        const categories = this.categoryReader.list();
        if (updated.creditCardId !== null) {
          await this.client.editMessageText(
            chatId,
            query.message.message_id,
            this.buildTransactionMessage(updated, categories, 'month'),
            { replyMarkup: this.buildMonthKeyboard(updated) },
          );
          return;
        }
        await this.client.editMessageText(
          chatId,
          query.message.message_id,
          this.buildTransactionMessage(updated, categories, 'category'),
          { replyMarkup: this.buildCategoryKeyboard(updated, categories) },
        );
      }
    } catch (err) {
      const msg = err instanceof DomainError ? err.message : 'Não foi possível atualizar o status.';
      await this.client.answerCallbackQuery(query.id, msg);
    }
  }

  private async handleMonthCallback(
    query: TelegramCallbackQuery,
    chatId: string,
    txId: number,
    competenceMonth: string,
  ): Promise<void> {
    try {
      const updated = this.transactionService.update(txId, { competenceMonth, applyToFuture: false });
      await this.client.answerCallbackQuery(query.id, `Fatura: ${competenceMonth}`);
      if (query.message) {
        const categories = this.categoryReader.list();
        await this.client.editMessageText(
          chatId,
          query.message.message_id,
          this.buildTransactionMessage(updated, categories, 'category'),
          { replyMarkup: this.buildCategoryKeyboard(updated, categories) },
        );
      }
    } catch (err) {
      const msg = err instanceof DomainError ? err.message : 'Não foi possível atualizar o mês da fatura.';
      await this.client.answerCallbackQuery(query.id, msg);
    }
  }

  private async handleCategoryCallback(
    query: TelegramCallbackQuery,
    chatId: string,
    txId: number,
    categoryId: number,
  ): Promise<void> {
    try {
      const updated = this.transactionService.update(txId, { categoryId, applyToFuture: false });
      const categories = this.categoryReader.list();
      const catName = categories.find((c) => c.id === categoryId)?.name ?? 'Atualizada';
      await this.client.answerCallbackQuery(query.id, `Categoria: ${catName}`);
      if (query.message) {
        await this.client.editMessageText(
          chatId,
          query.message.message_id,
          `${this.buildTransactionMessage(updated, categories, 'done')}\n\n${this.buildHealthSummaryText(updated.competenceMonth)}`,
        );
      }
    } catch (err) {
      const msg = err instanceof DomainError ? err.message : 'Não foi possível atualizar a categoria.';
      await this.client.answerCallbackQuery(query.id, msg);
    }
  }

  private performUndo(kind: 'tx' | 'group' | 'rec', id: number): void {
    if (kind === 'group') {
      this.installmentService.deleteGroup(id);
      return;
    }
    if (kind === 'rec') {
      if (!this.recurrenceService) {
        throw new DomainError('Serviço de recorrência indisponível.', 500, 'INTERNAL_ERROR');
      }
      this.recurrenceService.delete(id);
      return;
    }
    this.transactionService.delete(id);
  }

  private async handleUndoCommand(chatId: string, replyToMessageId?: number): Promise<void> {
    const last = this.lastActionByChat.get(chatId);
    if (!last) {
      await this.client.sendMessage(
        chatId,
        'Não há nenhum lançamento recente nesta sessão para desfazer.',
        { replyToMessageId },
      );
      return;
    }

    try {
      this.performUndo(last.kind, last.id);
      this.lastActionByChat.delete(chatId);
      await this.client.sendMessage(chatId, `↩️ Desfeito: ${last.description}`, { replyToMessageId });
    } catch (err) {
      const msg = err instanceof DomainError ? err.message : 'Não foi possível desfazer o último lançamento.';
      await this.client.sendMessage(chatId, `⚠️ ${msg}`, { replyToMessageId });
    }
  }

  private async handleSummaryCommand(chatId: string, replyToMessageId?: number): Promise<void> {
    const overview = this.overviewService.getMonthlyOverview(this.clock.currentMonthKey());
    const { summary, month } = overview;

    const text = [
      `📊 Resumo de ${month}`,
      '',
      'Realizado (pago/recebido):',
      `• Entradas: ${formatCentsBrl(summary.realizedIncomeCents)}`,
      `• Saídas: ${formatCentsBrl(summary.realizedExpenseCents)}`,
      `• Sobra: ${formatCentsBrl(summary.realizedBalanceCents)}`,
      '',
      'Projetado (inclui pendentes):',
      `• Entradas: ${formatCentsBrl(summary.projectedIncomeCents)}`,
      `• Saídas: ${formatCentsBrl(summary.projectedExpenseCents)}`,
      `• Sobra: ${formatCentsBrl(summary.projectedBalanceCents)}`,
    ].join('\n');

    await this.client.sendMessage(chatId, text, { replyToMessageId });
  }

  private async handleQuickTransaction(
    chatId: string,
    text: string,
    message: TelegramMessage,
    updateId: number,
  ): Promise<void> {
    const categories = this.categoryReader.list();
    const accounts = this.accountReader.list();
    const creditCards = this.creditCardReader.list();
    const referenceDateKey =
      typeof message.date === 'number' && Number.isFinite(message.date)
        ? dateKeyFromUnixSeconds(message.date)
        : this.clock.todayDateKey();

    try {
      const parsed = parseQuickMessage(text, {
        todayDateKey: referenceDateKey,
        categories,
        accounts,
        creditCards,
      });

      const categoryName = categories.find((c) => c.id === parsed.categoryId)?.name ?? 'Sem categoria';
      const cardName = creditCards.find((c) => c.id === parsed.creditCardId)?.name ?? null;
      const accountName = accounts.find((a) => a.id === parsed.accountId)?.name ?? null;

      if (parsed.recurrenceFrequency && this.recurrenceService) {
        const card = parsed.creditCardId
          ? creditCards.find((c) => c.id === parsed.creditCardId) ?? null
          : null;
        const startMonth = card
          ? calculateInvoiceMonth(parsed.transactionDate, card.closingDay)
          : monthKeyFromDate(parsed.transactionDate);
        const dayOfMonth = Number(parsed.transactionDate.slice(8, 10)) || 1;

        const rule = this.recurrenceService.create({
          description: parsed.description,
          type: parsed.type,
          amountCents: parsed.amountCents,
          frequency: parsed.recurrenceFrequency,
          dayOfMonth,
          categoryId: parsed.categoryId,
          accountId: parsed.accountId,
          creditCardId: parsed.creditCardId,
          startMonth,
          initialStatus: parsed.status,
        });

        this.stateRepo?.markMessageProcessed(chatId, message.message_id, updateId);
        this.lastActionByChat.set(chatId, {
          kind: 'rec',
          id: rule.id,
          description: `${parsed.description} (${parsed.recurrenceFrequency === 'yearly' ? 'anual' : 'mensal'})`,
        });

        const freqLabel = parsed.recurrenceFrequency === 'yearly' ? 'Anual' : 'Mensal';
        const confirmation = [
          `🔁 Recorrência criada (${freqLabel})`,
          `• Descrição: ${parsed.description}`,
          `• Valor: ${formatCentsBrl(parsed.amountCents)}`,
          `• Categoria: ${categoryName}`,
          cardName ? `• Cartão: ${cardName}` : accountName ? `• Conta: ${accountName}` : null,
          `• Início: ${startMonth} (dia ${dayOfMonth})`,
          `• Status inicial: ${parsed.status === 'paid' ? 'Pago' : 'Pendente'}`,
        ]
          .filter(Boolean)
          .join('\n');

        await this.client.sendMessage(chatId, confirmation, {
          replyToMessageId: message.message_id,
          replyMarkup: {
            inline_keyboard: [[{ text: '↩️ Desfazer', callback_data: `undo:rec:${rule.id}` }]],
          },
        });
        return;
      }

      if (parsed.installmentCount > 1) {
        const created = this.installmentService.createPurchase({
          description: parsed.description,
          totalAmountCents: parsed.amountCents,
          installmentCount: parsed.installmentCount,
          purchaseDate: parsed.transactionDate,
          creditCardId: parsed.creditCardId,
          accountId: parsed.accountId,
          categoryId: parsed.categoryId,
          source: 'telegram',
        });

        this.stateRepo?.markMessageProcessed(chatId, message.message_id, updateId);
        this.lastActionByChat.set(chatId, {
          kind: 'group',
          id: created.group.id,
          description: `${parsed.description} (${parsed.installmentCount}x)`,
        });

        const firstInstallment = created.transactions[0];
        const confirmation = [
          `✅ Parcelamento lançado (${parsed.installmentCount}x)`,
          `• Descrição: ${parsed.description}`,
          `• Total: ${formatCentsBrl(parsed.amountCents)}`,
          `• 1ª parcela: ${formatCentsBrl(firstInstallment.amountCents)} (${firstInstallment.competenceMonth})`,
          `• Categoria: ${categoryName}`,
          cardName ? `• Cartão: ${cardName}` : accountName ? `• Conta: ${accountName}` : null,
          `• Data: ${formatDateBr(parsed.transactionDate)}`,
        ]
          .filter(Boolean)
          .join('\n');

        await this.client.sendMessage(chatId, confirmation, {
          replyToMessageId: message.message_id,
          replyMarkup: {
            inline_keyboard: [[{ text: '↩️ Desfazer', callback_data: `undo:group:${created.group.id}` }]],
          },
        });
        return;
      }

      const created = this.transactionService.create({
        description: parsed.description,
        type: parsed.type,
        amountCents: parsed.amountCents,
        transactionDate: parsed.transactionDate,
        status: parsed.status,
        categoryId: parsed.categoryId,
        accountId: parsed.accountId,
        creditCardId: parsed.creditCardId,
        source: 'telegram',
      });

      this.stateRepo?.markMessageProcessed(chatId, message.message_id, updateId);
      this.lastActionByChat.set(chatId, {
        kind: 'tx',
        id: created.id,
        description: `${parsed.description} (${formatCentsBrl(parsed.amountCents)})`,
      });

      await this.client.sendMessage(
        chatId,
        this.buildTransactionMessage(created, categories, 'status'),
        {
          replyToMessageId: message.message_id,
          replyMarkup: this.buildStatusKeyboard(created),
        },
      );
    } catch (err) {
      this.stateRepo?.markMessageProcessed(chatId, message.message_id, updateId);
      const msg = err instanceof DomainError ? err.message : 'Erro inesperado ao registrar o lançamento.';
      await this.client.sendMessage(chatId, `⚠️ ${msg}`, {
        replyToMessageId: message.message_id,
      });
    }
  }

  private buildTransactionMessage(
    tx: TransactionRecord,
    categories: CategoryRecord[],
    step: 'status' | 'month' | 'category' | 'done',
  ): string {
    const categoryName = categories.find((c) => c.id === tx.categoryId)?.name ?? 'Sem categoria';
    const cardName = tx.creditCardId
      ? this.creditCardReader.findById(tx.creditCardId)?.name ?? null
      : null;
    const accountName = tx.accountId
      ? this.accountReader.findById(tx.accountId)?.name ?? null
      : null;
    const label = tx.type === 'income' ? 'Entrada lançada' : 'Despesa lançada';
    const statusLabel = tx.status === 'paid' ? 'Pago' : 'Pendente';

    const promptLine =
      step === 'status'
        ? tx.type === 'expense'
          ? 'Foi pago ou não?'
          : 'Já foi recebido?'
        : step === 'month'
          ? 'Em qual fatura entra (esse mês ou mês que vem)?'
          : step === 'category'
            ? 'Agora escolha a categoria:'
            : null;

    const lines = [
      `✅ ${label}`,
      `• Descrição: ${tx.description}`,
      `• Valor: ${formatCentsBrl(tx.amountCents)}`,
      `• Categoria: ${categoryName}`,
      cardName ? `• Cartão: ${cardName}` : accountName ? `• Conta: ${accountName}` : null,
      `• Data: ${formatDateBr(tx.transactionDate)} (comp. ${tx.competenceMonth})`,
      `• Status: ${statusLabel}`,
      promptLine ? '' : null,
      promptLine,
    ];

    return lines.filter((line) => line !== null).join('\n');
  }

  private buildStatusKeyboard(tx: TransactionRecord): TelegramInlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          { text: '✅ Pago', callback_data: `status:tx:${tx.id}:paid` },
          { text: '⏳ Pendente', callback_data: `status:tx:${tx.id}:pending` },
        ],
        [{ text: '↩️ Desfazer', callback_data: `undo:tx:${tx.id}` }],
      ],
    };
  }

  private buildMonthKeyboard(tx: TransactionRecord): TelegramInlineKeyboardMarkup {
    const thisMonth = monthKeyFromDate(tx.transactionDate);
    const nextMonth = addMonths(thisMonth, 1);

    return {
      inline_keyboard: [
        [
          {
            text: `${tx.competenceMonth === thisMonth ? '✓ ' : ''}📅 Esse mês (${thisMonth})`,
            callback_data: `month:tx:${tx.id}:${thisMonth}`,
          },
          {
            text: `${tx.competenceMonth === nextMonth ? '✓ ' : ''}➡️ Mês que vem (${nextMonth})`,
            callback_data: `month:tx:${tx.id}:${nextMonth}`,
          },
        ],
        [{ text: '↩️ Desfazer', callback_data: `undo:tx:${tx.id}` }],
      ],
    };
  }

  private buildCategoryKeyboard(
    tx: TransactionRecord,
    categories: CategoryRecord[],
  ): TelegramInlineKeyboardMarkup {
    const compatible = categories.filter((c) => c.type === 'both' || c.type === tx.type);
    const categoryRows: TelegramInlineKeyboardButton[][] = [];
    for (let i = 0; i < compatible.length; i += 2) {
      const pair = compatible.slice(i, i + 2).map((cat) => ({
        text: `${tx.categoryId === cat.id ? '✓ ' : ''}${cat.name}`,
        callback_data: `cat:tx:${tx.id}:${cat.id}`,
      }));
      categoryRows.push(pair);
    }

    return {
      inline_keyboard: [
        ...categoryRows,
        [{ text: '↩️ Desfazer', callback_data: `undo:tx:${tx.id}` }],
      ],
    };
  }

  private buildHealthSummaryText(month: string): string {
    const { summary } = this.overviewService.getMonthlyOverview(month);
    const income = summary.projectedIncomeCents;
    const balance = summary.projectedBalanceCents;

    let healthLabel: string;
    if (balance < 0) {
      healthLabel = '🔴 Alerta: projeção do mês está no negativo.';
    } else if (income > 0 && balance / income >= 0.2) {
      healthLabel = '🟢 Saudável: boa folga projetada no mês.';
    } else {
      healthLabel = '🟡 Atenção: margem apertada no mês.';
    }

    return [
      `🩺 Saúde financeira (${month})`,
      healthLabel,
      `• Sobra realizada: ${formatCentsBrl(summary.realizedBalanceCents)}`,
      `• Sobra projetada: ${formatCentsBrl(summary.projectedBalanceCents)}`,
      `• Saídas projetadas: ${formatCentsBrl(summary.projectedExpenseCents)}`,
      '',
      'Se precisar remover, use /desfazer.',
    ].join('\n');
  }

  private buildHelpText(): string {
    return [
      '💸 Controle Financeiro — Bot Local',
      '',
      'Envie uma mensagem curta para registrar um lançamento:',
      '• almoço 35,90',
      '• uber 24,50 nubank',
      '• notebook 3000 10x inter',
      '• netflix 55,90 mensal nubank',
      '• seguro 1200 anual',
      '• recebi salário 5000',
      '• mercado ontem 182,40',
      '• aluguel 1500 pendente',
      '• farmácia 48,90 12/12',
      '',
      'Comandos:',
      '/resumo — entradas, saídas e sobra do mês atual',
      '/desfazer — remove o último lançamento enviado',
      '/ajuda — exibe esta mensagem',
    ].join('\n');
  }
}
