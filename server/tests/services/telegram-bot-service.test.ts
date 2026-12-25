import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Clock } from '../../src/domain/clock.js';
import type {
  AccountRecord,
  CategoryRecord,
  CreditCardRecord,
  InstallmentGroupRecord,
  TransactionRecord,
  TransactionStatus,
} from '../../src/domain/types.js';
import type { AccountReader } from '../../src/repositories/ports/account-repository.js';
import type { CategoryReader } from '../../src/repositories/ports/category-repository.js';
import type { CreditCardReader } from '../../src/repositories/ports/credit-card-repository.js';
import type {
  CreateInstallmentGroupInput,
  InstallmentRepository,
} from '../../src/repositories/ports/installment-repository.js';
import type { OverviewMetricsReader } from '../../src/repositories/ports/overview-metrics-reader.js';
import type {
  SendMessageOptions,
  TelegramBotClient,
} from '../../src/repositories/ports/telegram-client.js';
import type { TelegramStateRepository } from '../../src/repositories/ports/telegram-state-repository.js';
import type {
  CreateTransactionInput,
  TransactionFilter,
  TransactionRepository,
  UpdateTransactionInput,
} from '../../src/repositories/ports/transaction-repository.js';
import { InstallmentService } from '../../src/services/installment-service.js';
import { OverviewService } from '../../src/services/overview-service.js';
import { TelegramBotService } from '../../src/services/telegram-bot-service.js';
import { TransactionService } from '../../src/services/transaction-service.js';

interface SentMessage {
  chatId: string;
  text: string;
  options?: SendMessageOptions;
  messageId: number;
}

class FakeTelegramClient implements TelegramBotClient {
  private msgSeq = 1;
  readonly sentMessages: SentMessage[] = [];
  readonly callbackAnswers: Array<{ id: string; text?: string }> = [];
  readonly editedMessages: Array<{
    chatId: string;
    messageId: number;
    text: string;
    options?: SendMessageOptions;
  }> = [];

  async getUpdates() {
    return [];
  }

  async sendMessage(chatId: string, text: string, options?: SendMessageOptions) {
    const messageId = this.msgSeq++;
    this.sentMessages.push({ chatId, text, options, messageId });
    return { messageId };
  }

  async answerCallbackQuery(callbackQueryId: string, text?: string) {
    this.callbackAnswers.push({ id: callbackQueryId, text });
  }

  async editMessageText(
    chatId: string,
    messageId: number,
    text: string,
    options?: SendMessageOptions,
  ) {
    this.editedMessages.push({ chatId, messageId, text, options });
  }
}

class InMemoryTxRepo implements TransactionRepository {
  private seq = 1;
  readonly items: TransactionRecord[] = [];

  listByFilter(filter: TransactionFilter): TransactionRecord[] {
    return this.items.filter((item) => item.competenceMonth === filter.month);
  }

  listByMonthRange(startMonth: string, endMonth: string): TransactionRecord[] {
    return this.items.filter((i) => i.competenceMonth >= startMonth && i.competenceMonth <= endMonth);
  }

  findById(id: number): TransactionRecord | null {
    return this.items.find((i) => i.id === id) ?? null;
  }

  findByRecurringRuleAndMonth(): TransactionRecord | null {
    return null;
  }

  create(input: CreateTransactionInput): TransactionRecord {
    const record: TransactionRecord = {
      id: this.seq++,
      description: input.description,
      type: input.type,
      amountCents: input.amountCents,
      transactionDate: input.transactionDate,
      competenceMonth: input.competenceMonth,
      status: input.status,
      categoryId: input.categoryId ?? null,
      accountId: input.accountId ?? null,
      creditCardId: input.creditCardId ?? null,
      installmentGroupId: input.installmentGroupId ?? null,
      installmentNumber: input.installmentNumber ?? null,
      installmentCount: null,
      recurringRuleId: input.recurringRuleId ?? null,
      source: input.source,
      notes: input.notes ?? null,
      createdAt: '2026-12-24T12:00:00.000Z',
    };
    this.items.push(record);
    return record;
  }

  createMany(inputs: CreateTransactionInput[]): TransactionRecord[] {
    return inputs.map((input) => this.create(input));
  }

  update(id: number, patch: UpdateTransactionInput): TransactionRecord | null {
    const item = this.findById(id);
    if (!item) return null;
    Object.assign(item, patch);
    return item;
  }

  updateStatus(id: number, status: TransactionStatus): TransactionRecord | null {
    const item = this.findById(id);
    if (!item) return null;
    item.status = status;
    return item;
  }

  updatePendingByRecurringRule(): number {
    return 0;
  }

  delete(id: number): boolean {
    const idx = this.items.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    this.items.splice(idx, 1);
    return true;
  }

  markCreditCardInvoicePaid(): number {
    return 0;
  }
}

class InMemoryInstallmentRepo implements InstallmentRepository {
  private groupSeq = 1;
  readonly groups: InstallmentGroupRecord[] = [];

  constructor(private readonly txRepo: InMemoryTxRepo) {}

  listGroups(): InstallmentGroupRecord[] {
    return this.groups;
  }

  createGroupWithTransactions(
    groupInput: CreateInstallmentGroupInput,
    transactionInputs: Omit<CreateTransactionInput, 'installmentGroupId'>[],
  ) {
    const group: InstallmentGroupRecord = {
      id: this.groupSeq++,
      description: groupInput.description,
      totalAmountCents: groupInput.totalAmountCents,
      installmentCount: groupInput.installmentCount,
      creditCardId: groupInput.creditCardId ?? null,
      categoryId: groupInput.categoryId ?? null,
      purchaseDate: groupInput.purchaseDate,
      firstCompetenceMonth: groupInput.firstCompetenceMonth,
      createdAt: '2026-12-24T12:00:00.000Z',
    };
    this.groups.push(group);
    const transactions = transactionInputs.map((item) =>
      this.txRepo.create({ ...item, installmentGroupId: group.id }),
    );
    return { group, transactions };
  }

  deleteGroup(id: number): boolean {
    const idx = this.groups.findIndex((g) => g.id === id);
    if (idx === -1) return false;
    this.groups.splice(idx, 1);
    for (let i = this.txRepo.items.length - 1; i >= 0; i -= 1) {
      if (this.txRepo.items[i].installmentGroupId === id) {
        this.txRepo.items.splice(i, 1);
      }
    }
    return true;
  }
}

class InMemoryTelegramStateRepo implements TelegramStateRepository {
  lastUpdateId: number | null = null;
  private readonly processed = new Set<string>();

  getLastUpdateId(): number | null {
    return this.lastUpdateId;
  }

  setLastUpdateId(updateId: number): void {
    this.lastUpdateId = updateId;
  }

  isMessageProcessed(chatId: string, messageId: number): boolean {
    return this.processed.has(`${chatId}:${messageId}`);
  }

  markMessageProcessed(chatId: string, messageId: number): void {
    this.processed.add(`${chatId}:${messageId}`);
  }
}

function createHarness(allowedChatIds: string[]) {
  const categories: CategoryRecord[] = [
    { id: 1, name: 'Alimentação', type: 'expense', color: '#f59e0b', isDefault: true, createdAt: '' },
    { id: 2, name: 'Compras', type: 'expense', color: '#f97316', isDefault: true, createdAt: '' },
  ];
  const accounts: AccountRecord[] = [
    { id: 10, name: 'Carteira', type: 'wallet', color: '#0ea5e9', isArchived: false, createdAt: '' },
  ];
  const cards: CreditCardRecord[] = [
    { id: 20, name: 'Nubank', closingDay: 20, dueDay: 27, limitCents: null, color: '#8b5cf6', isArchived: false, createdAt: '' },
  ];

  const categoryReader: CategoryReader = {
    list: () => categories,
    findById: (id) => categories.find((c) => c.id === id) ?? null,
    count: () => categories.length,
  };
  const accountReader: AccountReader = {
    list: () => accounts,
    findById: (id) => accounts.find((a) => a.id === id) ?? null,
  };
  const cardReader: CreditCardReader = {
    list: () => cards,
    findById: (id) => cards.find((c) => c.id === id) ?? null,
  };
  const metricsReader: OverviewMetricsReader = {
    countCreditCards: () => cards.length,
    countPurchasePlans: () => 0,
  };
  const clock: Clock = {
    todayDateKey: () => '2026-12-24',
    currentMonthKey: () => '2026-12',
    nowIso: () => '2026-12-24T12:00:00.000Z',
  };

  const txRepo = new InMemoryTxRepo();
  const installmentRepo = new InMemoryInstallmentRepo(txRepo);
  const txService = new TransactionService(txRepo, categoryReader, accountReader, cardReader);
  const installmentService = new InstallmentService(installmentRepo, cardReader, categoryReader, accountReader);
  const overviewService = new OverviewService(txRepo, categoryReader, metricsReader, clock);
  const client = new FakeTelegramClient();
  const stateRepo = new InMemoryTelegramStateRepo();
  const bot = new TelegramBotService(
    client,
    txService,
    installmentService,
    overviewService,
    categoryReader,
    accountReader,
    cardReader,
    clock,
    { allowedChatIds, stateRepo },
  );

  return { bot, client, txRepo, installmentRepo, stateRepo };
}

describe('TelegramBotService', () => {
  it('quando whitelist está vazia, devolve chat_id e não cria lançamento', async () => {
    const { bot, client, txRepo } = createHarness([]);
    await bot.handleUpdate({
      update_id: 1,
      message: { message_id: 1, chat: { id: 999 }, text: 'almoço 35,90' },
    });

    assert.equal(txRepo.items.length, 0);
    assert.equal(client.sentMessages.length, 1);
    assert.match(client.sentMessages[0].text, /999/);
  });

  it('ignora mensagem de chat não autorizado', async () => {
    const { bot, client, txRepo } = createHarness(['123']);
    await bot.handleUpdate({
      update_id: 1,
      message: { message_id: 1, chat: { id: 456 }, text: 'almoço 35,90' },
    });

    assert.equal(txRepo.items.length, 0);
    assert.equal(client.sentMessages.length, 0);
  });

  it('cria transação simples com source=telegram e permite desfazer pelo botão inline', async () => {
    const { bot, client, txRepo } = createHarness(['123']);
    await bot.handleUpdate({
      update_id: 1,
      message: { message_id: 1, chat: { id: 123 }, text: 'almoço 35,90' },
    });

    assert.equal(txRepo.items.length, 1);
    assert.equal(txRepo.items[0].source, 'telegram');
    assert.equal(txRepo.items[0].amountCents, 3590);
    assert.equal(txRepo.items[0].status, 'pending');
    assert.equal(txRepo.items[0].categoryId, 1);

    const statusRows = client.sentMessages[0].options?.replyMarkup?.inline_keyboard ?? [];
    const paidBtn = statusRows[0].find((b) => b.callback_data === `status:tx:${txRepo.items[0].id}:paid`);
    assert.ok(paidBtn);
    assert.equal(
      statusRows.flat().some((b) => b.callback_data.startsWith('cat:')),
      false,
    );

    await bot.handleUpdate({
      update_id: 2,
      callback_query: {
        id: 'cb-paid',
        data: paidBtn!.callback_data,
        message: { message_id: client.sentMessages[0].messageId, chat: { id: 123 } },
      },
    });
    assert.equal(txRepo.items[0].status, 'paid');

    const categoryRows = client.editedMessages[0].options?.replyMarkup?.inline_keyboard ?? [];
    const comprasBtn = categoryRows.flat().find((b) => b.callback_data === `cat:tx:${txRepo.items[0].id}:2`);
    assert.ok(comprasBtn);
    assert.equal(
      categoryRows.flat().some((b) => b.callback_data.startsWith('status:')),
      false,
    );

    await bot.handleUpdate({
      update_id: 3,
      callback_query: {
        id: 'cb-cat',
        data: comprasBtn!.callback_data,
        message: { message_id: client.sentMessages[0].messageId, chat: { id: 123 } },
      },
    });
    assert.equal(txRepo.items[0].categoryId, 2);
    assert.equal(client.editedMessages[1].options?.replyMarkup, undefined);
    assert.match(client.editedMessages[1].text, /Saúde financeira/);

    await bot.handleUpdate({
      update_id: 4,
      message: { message_id: 2, chat: { id: 123 }, text: '/desfazer' },
    });

    assert.equal(txRepo.items.length, 0);
  });

  it('em compra no cartão pergunta status, depois esse mês/mês que vem, depois categoria', async () => {
    const { bot, client, txRepo } = createHarness(['123']);
    await bot.handleUpdate({
      update_id: 1,
      message: { message_id: 1, chat: { id: 123 }, text: 'uber 24,50 nubank' },
    });

    assert.equal(txRepo.items.length, 1);
    assert.equal(txRepo.items[0].creditCardId, 20);
    assert.equal(txRepo.items[0].competenceMonth, '2027-01');

    const pendingBtn = client.sentMessages[0].options?.replyMarkup?.inline_keyboard[0][1];
    assert.equal(pendingBtn?.callback_data, `status:tx:${txRepo.items[0].id}:pending`);

    await bot.handleUpdate({
      update_id: 2,
      callback_query: {
        id: 'cb-status',
        data: pendingBtn!.callback_data,
        message: { message_id: client.sentMessages[0].messageId, chat: { id: 123 } },
      },
    });

    const monthRows = client.editedMessages[0].options?.replyMarkup?.inline_keyboard ?? [];
    const thisMonthBtn = monthRows[0].find(
      (b) => b.callback_data === `month:tx:${txRepo.items[0].id}:2026-12`,
    );
    const nextMonthBtn = monthRows[0].find(
      (b) => b.callback_data === `month:tx:${txRepo.items[0].id}:2027-01`,
    );
    assert.ok(thisMonthBtn);
    assert.ok(nextMonthBtn);
    assert.match(nextMonthBtn!.text, /^✓ /);

    await bot.handleUpdate({
      update_id: 3,
      callback_query: {
        id: 'cb-month',
        data: thisMonthBtn!.callback_data,
        message: { message_id: client.sentMessages[0].messageId, chat: { id: 123 } },
      },
    });
    assert.equal(txRepo.items[0].competenceMonth, '2026-12');

    const categoryRows = client.editedMessages[1].options?.replyMarkup?.inline_keyboard ?? [];
    const catBtn = categoryRows.flat().find((b) => b.callback_data === `cat:tx:${txRepo.items[0].id}:1`);
    assert.ok(catBtn);

    await bot.handleUpdate({
      update_id: 4,
      callback_query: {
        id: 'cb-cat',
        data: catBtn!.callback_data,
        message: { message_id: client.sentMessages[0].messageId, chat: { id: 123 } },
      },
    });
    assert.equal(txRepo.items[0].categoryId, 1);
    assert.equal(client.editedMessages[2].options?.replyMarkup, undefined);
    assert.match(client.editedMessages[2].text, /Saúde financeira \(2026-12\)/);
  });

  it('cria compra parcelada respeitando fechamento do cartão e desfaz com /desfazer', async () => {
    const { bot, client, txRepo, installmentRepo } = createHarness(['123']);
    await bot.handleUpdate({
      update_id: 1,
      message: { message_id: 1, chat: { id: 123 }, text: 'notebook 3000 3x nubank' },
    });

    assert.equal(installmentRepo.groups.length, 1);
    assert.equal(txRepo.items.length, 3);
    assert.equal(txRepo.items[0].competenceMonth, '2027-01');
    assert.equal(txRepo.items[0].source, 'telegram');

    await bot.handleUpdate({
      update_id: 2,
      message: { message_id: 2, chat: { id: 123 }, text: '/desfazer' },
    });

    assert.equal(installmentRepo.groups.length, 0);
    assert.equal(txRepo.items.length, 0);
    assert.match(client.sentMessages[1].text, /Desfeito/);
  });

  it('deduplica mensagem repetida, usa message.date e responde em reply', async () => {
    const { bot, client, txRepo } = createHarness(['123', '456']);
    const yesterdayUnix = Math.floor(new Date('2026-12-22T15:00:00-03:00').getTime() / 1000);

    await bot.handleUpdate({
      update_id: 10,
      message: { message_id: 77, date: yesterdayUnix, chat: { id: 123 }, text: 'café 12,50' },
    });
    await bot.handleUpdate({
      update_id: 11,
      message: { message_id: 77, date: yesterdayUnix, chat: { id: 123 }, text: 'café 12,50' },
    });
    await bot.handleUpdate({
      update_id: 12,
      message: { message_id: 77, date: yesterdayUnix, chat: { id: 456 }, text: 'pão 8,00' },
    });

    assert.equal(txRepo.items.length, 2);
    assert.equal(txRepo.items[0].transactionDate, '2026-12-22');
    assert.equal(client.sentMessages[0].options?.replyToMessageId, 77);
    assert.equal(client.sentMessages[1].options?.replyToMessageId, 77);
  });

  it('responde /resumo e /ajuda', async () => {
    const { bot, client } = createHarness(['123']);
    await bot.handleUpdate({
      update_id: 1,
      message: { message_id: 1, chat: { id: 123 }, text: 'almoço 35,90' },
    });
    await bot.handleUpdate({
      update_id: 2,
      message: { message_id: 2, chat: { id: 123 }, text: '/resumo' },
    });
    await bot.handleUpdate({
      update_id: 3,
      message: { message_id: 3, chat: { id: 123 }, text: '/ajuda' },
    });

    assert.match(client.sentMessages[1].text, /Resumo de 2026-12/);
    assert.match(client.sentMessages[1].text, /R\$ 35,90/);
    assert.match(client.sentMessages[2].text, /Controle Financeiro/);
  });
});
