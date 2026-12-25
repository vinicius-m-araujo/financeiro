import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const timestampNow = () => new Date().toISOString();

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type', { enum: ['income', 'expense', 'both'] }).notNull().default('expense'),
  color: text('color').notNull().default('#64748b'),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const accounts = sqliteTable('accounts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type', { enum: ['checking', 'wallet', 'savings', 'other'] }).notNull().default('checking'),
  color: text('color').notNull().default('#0ea5e9'),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const creditCards = sqliteTable('credit_cards', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  closingDay: integer('closing_day').notNull(),
  dueDay: integer('due_day').notNull(),
  limitCents: integer('limit_cents'),
  color: text('color').notNull().default('#8b5cf6'),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const installmentGroups = sqliteTable('installment_groups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  description: text('description').notNull(),
  totalAmountCents: integer('total_amount_cents').notNull(),
  installmentCount: integer('installment_count').notNull(),
  creditCardId: integer('credit_card_id').references(() => creditCards.id, { onDelete: 'set null' }),
  categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
  purchaseDate: text('purchase_date').notNull(),
  firstCompetenceMonth: text('first_competence_month').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const recurringRules = sqliteTable('recurring_rules', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  description: text('description').notNull(),
  type: text('type', { enum: ['income', 'expense'] }).notNull(),
  amountCents: integer('amount_cents').notNull(),
  frequency: text('frequency', { enum: ['monthly', 'yearly'] }).notNull().default('monthly'),
  dayOfMonth: integer('day_of_month').notNull().default(1),
  categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
  accountId: integer('account_id').references(() => accounts.id, { onDelete: 'set null' }),
  creditCardId: integer('credit_card_id').references(() => creditCards.id, { onDelete: 'set null' }),
  startMonth: text('start_month').notNull(),
  endMonth: text('end_month'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const recurringSkips = sqliteTable('recurring_skips', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  recurringRuleId: integer('recurring_rule_id')
    .notNull()
    .references(() => recurringRules.id, { onDelete: 'cascade' }),
  competenceMonth: text('competence_month').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  description: text('description').notNull(),
  type: text('type', { enum: ['income', 'expense'] }).notNull(),
  amountCents: integer('amount_cents').notNull(),
  transactionDate: text('transaction_date').notNull(),
  competenceMonth: text('competence_month').notNull(),
  status: text('status', { enum: ['pending', 'paid'] }).notNull().default('paid'),
  categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
  accountId: integer('account_id').references(() => accounts.id, { onDelete: 'set null' }),
  creditCardId: integer('credit_card_id').references(() => creditCards.id, { onDelete: 'set null' }),
  installmentGroupId: integer('installment_group_id').references(() => installmentGroups.id, {
    onDelete: 'cascade',
  }),
  installmentNumber: integer('installment_number'),
  recurringRuleId: integer('recurring_rule_id').references(() => recurringRules.id, {
    onDelete: 'set null',
  }),
  source: text('source', { enum: ['manual', 'csv', 'recurring', 'plan', 'telegram'] }).notNull().default('manual'),
  notes: text('notes'),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const purchasePlans = sqliteTable('purchase_plans', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  estimatedAmountCents: integer('estimated_amount_cents').notNull(),
  installmentCount: integer('installment_count').notNull().default(1),
  creditCardId: integer('credit_card_id').references(() => creditCards.id, { onDelete: 'set null' }),
  categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
  plannedStartMonth: text('planned_start_month').notNull(),
  priority: text('priority', { enum: ['low', 'medium', 'high'] }).notNull().default('medium'),
  isSimulated: integer('is_simulated', { mode: 'boolean' }).notNull().default(true),
  status: text('status', { enum: ['planned', 'converted', 'discarded'] }).notNull().default('planned'),
  notes: text('notes'),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const savingsBoxes = sqliteTable('savings_boxes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  targetAmountCents: integer('target_amount_cents').notNull(),
  currentAmountCents: integer('current_amount_cents').notNull().default(0),
  targetMonth: text('target_month'),
  color: text('color').notNull().default('#15803d'),
  notes: text('notes'),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const savingsBoxMovements = sqliteTable('savings_box_movements', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  boxId: integer('box_id')
    .notNull()
    .references(() => savingsBoxes.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['deposit', 'withdraw'] }).notNull(),
  amountCents: integer('amount_cents').notNull(),
  movementDate: text('movement_date').notNull(),
  notes: text('notes'),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});

export const telegramState = sqliteTable('telegram_state', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull().$defaultFn(timestampNow),
});

export const telegramProcessedMessages = sqliteTable('telegram_processed_messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  chatId: text('chat_id').notNull(),
  messageId: integer('message_id').notNull(),
  updateId: integer('update_id').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(timestampNow),
});
