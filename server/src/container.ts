import { Hono } from 'hono';
import { db, sqlite } from './db/index.js';
import { systemClock } from './domain/clock.js';
import { SqliteAccountRepository } from './repositories/sqlite/sqlite-account-repository.js';
import { SqliteCategoryRepository } from './repositories/sqlite/sqlite-category-repository.js';
import { SqliteOverviewMetricsReader } from './repositories/sqlite/sqlite-overview-counts.js';
import { SqliteTransactionRepository } from './repositories/sqlite/sqlite-transaction-repository.js';
import { createAccountsRouter } from './routes/accounts.js';
import { createCategoriesRouter } from './routes/categories.js';
import { handleAppError } from './routes/error-handler.js';
import { createHealthRouter } from './routes/health.js';
import { createTransactionsRouter } from './routes/transactions.js';
import { AccountService } from './services/account-service.js';
import { CategoryService } from './services/category-service.js';
import { OverviewService } from './services/overview-service.js';
import { TransactionService } from './services/transaction-service.js';

export function createApiApp(): Hono {
  const categoryRepo = new SqliteCategoryRepository(db);
  const accountRepo = new SqliteAccountRepository(db);
  const transactionRepo = new SqliteTransactionRepository(db);
  const overviewMetrics = new SqliteOverviewMetricsReader(db);

  const categoryService = new CategoryService(categoryRepo);
  const accountService = new AccountService(accountRepo);
  const transactionService = new TransactionService(transactionRepo, categoryRepo, accountRepo);
  const overviewService = new OverviewService(
    transactionRepo,
    categoryRepo,
    overviewMetrics,
    systemClock,
  );

  const api = new Hono();
  api.onError(handleAppError);

  const checkDatabase = (): boolean => {
    const row = sqlite.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
    return row?.ok === 1;
  };

  api.route('/', createHealthRouter(overviewService, checkDatabase));
  api.route('/categories', createCategoriesRouter(categoryService));
  api.route('/accounts', createAccountsRouter(accountService));
  api.route('/transactions', createTransactionsRouter(transactionService, systemClock));

  return api;
}
