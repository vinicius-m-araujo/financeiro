import { Hono } from 'hono';
import { db, sqlite } from './db/index.js';
import { systemClock } from './domain/clock.js';
import { GenericBrazilianCsvParser } from './domain/csv-parser.js';
import { env } from './env.js';
import { SqliteAccountRepository } from './repositories/sqlite/sqlite-account-repository.js';
import { SqliteBackupProvider } from './repositories/sqlite/sqlite-backup-provider.js';
import { SqliteCategoryRepository } from './repositories/sqlite/sqlite-category-repository.js';
import { SqliteCreditCardRepository } from './repositories/sqlite/sqlite-credit-card-repository.js';
import { SqliteInstallmentRepository } from './repositories/sqlite/sqlite-installment-repository.js';
import { SqliteOverviewMetricsReader } from './repositories/sqlite/sqlite-overview-counts.js';
import { SqlitePurchasePlanRepository } from './repositories/sqlite/sqlite-purchase-plan-repository.js';
import { SqliteRecurrenceRepository } from './repositories/sqlite/sqlite-recurrence-repository.js';
import { SqliteSavingsBoxRepository } from './repositories/sqlite/sqlite-savings-box-repository.js';
import { SqliteTelegramStateRepository } from './repositories/sqlite/sqlite-telegram-state-repository.js';
import { SqliteTransactionRepository } from './repositories/sqlite/sqlite-transaction-repository.js';
import { AppsScriptInboxClient } from './repositories/telegram/apps-script-inbox-client.js';
import { HttpTelegramBotClient } from './repositories/telegram/http-telegram-client.js';
import { createAccountsRouter } from './routes/accounts.js';
import { createCategoriesRouter } from './routes/categories.js';
import { createCreditCardsRouter } from './routes/credit-cards.js';
import { handleAppError } from './routes/error-handler.js';
import { createHealthRouter } from './routes/health.js';
import { createImportExportRouter } from './routes/import-export.js';
import { createInstallmentsRouter } from './routes/installments.js';
import { createProjectionRouter } from './routes/projection.js';
import { createPurchasePlansRouter } from './routes/purchase-plans.js';
import { createRecurrencesRouter } from './routes/recurrences.js';
import { createSavingsBoxesRouter } from './routes/savings-boxes.js';
import { createTransactionsRouter } from './routes/transactions.js';
import { AccountService } from './services/account-service.js';
import { CategoryService } from './services/category-service.js';
import { CreditCardService } from './services/credit-card-service.js';
import { ImportExportService } from './services/import-export-service.js';
import { InstallmentService } from './services/installment-service.js';
import { OverviewService } from './services/overview-service.js';
import { ProjectionService } from './services/projection-service.js';
import { PurchasePlanService } from './services/purchase-plan-service.js';
import { RecurrenceService } from './services/recurrence-service.js';
import { SavingsBoxService } from './services/savings-box-service.js';
import { TelegramBotService } from './services/telegram-bot-service.js';
import { TransactionService } from './services/transaction-service.js';

export function createAppContainer(): {
  api: Hono;
  importExportService: ImportExportService;
  telegramBotService: TelegramBotService | null;
} {
  const categoryRepo = new SqliteCategoryRepository(db);
  const accountRepo = new SqliteAccountRepository(db);
  const creditCardRepo = new SqliteCreditCardRepository(db);
  const installmentRepo = new SqliteInstallmentRepository(db);
  const recurrenceRepo = new SqliteRecurrenceRepository(db);
  const purchasePlanRepo = new SqlitePurchasePlanRepository(db);
  const savingsBoxRepo = new SqliteSavingsBoxRepository(db);
  const transactionRepo = new SqliteTransactionRepository(db);
  const overviewMetrics = new SqliteOverviewMetricsReader(db);
  const backupProvider = new SqliteBackupProvider(sqlite);

  const categoryService = new CategoryService(categoryRepo);
  const accountService = new AccountService(accountRepo);
  const creditCardService = new CreditCardService(creditCardRepo, transactionRepo);
  const installmentService = new InstallmentService(
    installmentRepo,
    creditCardRepo,
    categoryRepo,
    accountRepo,
  );
  const purchasePlanService = new PurchasePlanService(
    purchasePlanRepo,
    categoryRepo,
    creditCardRepo,
    transactionRepo,
    installmentService,
    systemClock,
  );
  const recurrenceService = new RecurrenceService(
    recurrenceRepo,
    transactionRepo,
    categoryRepo,
    accountRepo,
    creditCardRepo,
  );
  const projectionService = new ProjectionService(
    transactionRepo,
    recurrenceRepo,
    purchasePlanRepo,
    systemClock,
  );
  const importExportService = new ImportExportService(
    [new GenericBrazilianCsvParser()],
    transactionRepo,
    categoryRepo,
    accountRepo,
    creditCardRepo,
    backupProvider,
    systemClock,
    {
      backupDir: env.backupDir,
      retentionCount: env.backupRetentionCount,
      snapshotCooldownMs: env.snapshotCooldownMs,
    },
  );
  const transactionService = new TransactionService(
    transactionRepo,
    categoryRepo,
    accountRepo,
    creditCardRepo,
    recurrenceService,
    recurrenceRepo,
    recurrenceRepo,
  );
  const overviewService = new OverviewService(
    transactionRepo,
    categoryRepo,
    overviewMetrics,
    systemClock,
    recurrenceService,
  );
  const savingsBoxService = new SavingsBoxService(
    savingsBoxRepo,
    systemClock,
    transactionService,
    recurrenceService,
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
  api.route('/credit-cards', createCreditCardsRouter(creditCardService, systemClock));
  api.route('/installments', createInstallmentsRouter(installmentService));
  api.route('/recurrences', createRecurrencesRouter(recurrenceService, systemClock));
  api.route('/projection', createProjectionRouter(projectionService));
  api.route('/purchase-plans', createPurchasePlansRouter(purchasePlanService));
  api.route('/savings-boxes', createSavingsBoxesRouter(savingsBoxService));
  api.route('/import-export', createImportExportRouter(importExportService));
  api.route('/transactions', createTransactionsRouter(transactionService, systemClock));

  const telegramBotService = env.telegramBotToken
    ? new TelegramBotService(
        new HttpTelegramBotClient(env.telegramBotToken),
        transactionService,
        installmentService,
        overviewService,
        categoryRepo,
        accountRepo,
        creditCardRepo,
        systemClock,
        {
          allowedChatIds: env.telegramAllowedChatIds,
          pollingTimeoutSec: env.telegramPollingTimeoutSec,
          stateRepo: new SqliteTelegramStateRepository(db),
          recurrenceService,
          updateSource:
            env.telegramInboxUrl && env.telegramInboxSecret
              ? new AppsScriptInboxClient(env.telegramInboxUrl, env.telegramInboxSecret)
              : undefined,
        },
      )
    : null;

  return { api, importExportService, telegramBotService };
}
