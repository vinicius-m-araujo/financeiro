using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class CategoryEntity
{
    public long Id { get; set; }
    public string Name { get; set; } = "";
    public string Type { get; set; } = "expense";
    public string Color { get; set; } = "#64748b";
    public int IsDefault { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class AccountEntity
{
    public long Id { get; set; }
    public string Name { get; set; } = "";
    public string Type { get; set; } = "checking";
    public string Color { get; set; } = "#0ea5e9";
    public int IsArchived { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class CreditCardEntity
{
    public long Id { get; set; }
    public string Name { get; set; } = "";
    public int ClosingDay { get; set; }
    public int DueDay { get; set; }
    public long? LimitCents { get; set; }
    public string Color { get; set; } = "#8b5cf6";
    public int IsArchived { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class InstallmentGroupEntity
{
    public long Id { get; set; }
    public string Description { get; set; } = "";
    public long TotalAmountCents { get; set; }
    public int InstallmentCount { get; set; }
    public long? CreditCardId { get; set; }
    public long? CategoryId { get; set; }
    public string PurchaseDate { get; set; } = "";
    public string FirstCompetenceMonth { get; set; } = "";
    public string CreatedAt { get; set; } = "";
}

public sealed class RecurringRuleEntity
{
    public long Id { get; set; }
    public string Description { get; set; } = "";
    public string Type { get; set; } = "expense";
    public long AmountCents { get; set; }
    public string Frequency { get; set; } = "monthly";
    public int DayOfMonth { get; set; } = 1;
    public long? CategoryId { get; set; }
    public long? AccountId { get; set; }
    public long? CreditCardId { get; set; }
    public string StartMonth { get; set; } = "";
    public string? EndMonth { get; set; }
    public int IsActive { get; set; } = 1;
    public string CreatedAt { get; set; } = "";
}

public sealed class RecurringSkipEntity
{
    public long Id { get; set; }
    public long RecurringRuleId { get; set; }
    public string CompetenceMonth { get; set; } = "";
    public string CreatedAt { get; set; } = "";
}

public sealed class TransactionEntity
{
    public long Id { get; set; }
    public string Description { get; set; } = "";
    public string Type { get; set; } = "expense";
    public long AmountCents { get; set; }
    public string TransactionDate { get; set; } = "";
    public string CompetenceMonth { get; set; } = "";
    public string Status { get; set; } = "paid";
    public long? CategoryId { get; set; }
    public long? AccountId { get; set; }
    public long? CreditCardId { get; set; }
    public long? InstallmentGroupId { get; set; }
    public int? InstallmentNumber { get; set; }
    public long? RecurringRuleId { get; set; }
    public string Source { get; set; } = "manual";
    public string? Notes { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class PurchasePlanEntity
{
    public long Id { get; set; }
    public string Name { get; set; } = "";
    public long EstimatedAmountCents { get; set; }
    public int InstallmentCount { get; set; } = 1;
    public long? CreditCardId { get; set; }
    public long? CategoryId { get; set; }
    public string PlannedStartMonth { get; set; } = "";
    public string Priority { get; set; } = "medium";
    public int IsSimulated { get; set; } = 1;
    public string Status { get; set; } = "planned";
    public string? Notes { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class SavingsBoxEntity
{
    public long Id { get; set; }
    public string Name { get; set; } = "";
    public long TargetAmountCents { get; set; }
    public long CurrentAmountCents { get; set; }
    public string? TargetMonth { get; set; }
    public string Color { get; set; } = "#15803d";
    public string? Notes { get; set; }
    public int IsArchived { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class SavingsBoxMovementEntity
{
    public long Id { get; set; }
    public long BoxId { get; set; }
    public string Type { get; set; } = "deposit";
    public long AmountCents { get; set; }
    public string MovementDate { get; set; } = "";
    public string? Notes { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class TelegramStateEntity
{
    public string Key { get; set; } = "";
    public string Value { get; set; } = "";
    public string UpdatedAt { get; set; } = "";
}

public sealed class TelegramProcessedMessageEntity
{
    public long Id { get; set; }
    public string ChatId { get; set; } = "";
    public long MessageId { get; set; }
    public long UpdateId { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class FinanceiroDbContext(DbContextOptions<FinanceiroDbContext> options) : DbContext(options)
{
    public DbSet<CategoryEntity> Categories => Set<CategoryEntity>();
    public DbSet<AccountEntity> Accounts => Set<AccountEntity>();
    public DbSet<CreditCardEntity> CreditCards => Set<CreditCardEntity>();
    public DbSet<InstallmentGroupEntity> InstallmentGroups => Set<InstallmentGroupEntity>();
    public DbSet<RecurringRuleEntity> RecurringRules => Set<RecurringRuleEntity>();
    public DbSet<RecurringSkipEntity> RecurringSkips => Set<RecurringSkipEntity>();
    public DbSet<TransactionEntity> Transactions => Set<TransactionEntity>();
    public DbSet<PurchasePlanEntity> PurchasePlans => Set<PurchasePlanEntity>();
    public DbSet<SavingsBoxEntity> SavingsBoxes => Set<SavingsBoxEntity>();
    public DbSet<SavingsBoxMovementEntity> SavingsBoxMovements => Set<SavingsBoxMovementEntity>();
    public DbSet<TelegramStateEntity> TelegramState => Set<TelegramStateEntity>();
    public DbSet<TelegramProcessedMessageEntity> TelegramProcessedMessages => Set<TelegramProcessedMessageEntity>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<CategoryEntity>(e =>
        {
            e.ToTable("categories");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Name).HasColumnName("name");
            e.Property(x => x.Type).HasColumnName("type");
            e.Property(x => x.Color).HasColumnName("color");
            e.Property(x => x.IsDefault).HasColumnName("is_default");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<AccountEntity>(e =>
        {
            e.ToTable("accounts");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Name).HasColumnName("name");
            e.Property(x => x.Type).HasColumnName("type");
            e.Property(x => x.Color).HasColumnName("color");
            e.Property(x => x.IsArchived).HasColumnName("is_archived");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<CreditCardEntity>(e =>
        {
            e.ToTable("credit_cards");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Name).HasColumnName("name");
            e.Property(x => x.ClosingDay).HasColumnName("closing_day");
            e.Property(x => x.DueDay).HasColumnName("due_day");
            e.Property(x => x.LimitCents).HasColumnName("limit_cents");
            e.Property(x => x.Color).HasColumnName("color");
            e.Property(x => x.IsArchived).HasColumnName("is_archived");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<InstallmentGroupEntity>(e =>
        {
            e.ToTable("installment_groups");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Description).HasColumnName("description");
            e.Property(x => x.TotalAmountCents).HasColumnName("total_amount_cents");
            e.Property(x => x.InstallmentCount).HasColumnName("installment_count");
            e.Property(x => x.CreditCardId).HasColumnName("credit_card_id");
            e.Property(x => x.CategoryId).HasColumnName("category_id");
            e.Property(x => x.PurchaseDate).HasColumnName("purchase_date");
            e.Property(x => x.FirstCompetenceMonth).HasColumnName("first_competence_month");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<RecurringRuleEntity>(e =>
        {
            e.ToTable("recurring_rules");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Description).HasColumnName("description");
            e.Property(x => x.Type).HasColumnName("type");
            e.Property(x => x.AmountCents).HasColumnName("amount_cents");
            e.Property(x => x.Frequency).HasColumnName("frequency");
            e.Property(x => x.DayOfMonth).HasColumnName("day_of_month");
            e.Property(x => x.CategoryId).HasColumnName("category_id");
            e.Property(x => x.AccountId).HasColumnName("account_id");
            e.Property(x => x.CreditCardId).HasColumnName("credit_card_id");
            e.Property(x => x.StartMonth).HasColumnName("start_month");
            e.Property(x => x.EndMonth).HasColumnName("end_month");
            e.Property(x => x.IsActive).HasColumnName("is_active");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<RecurringSkipEntity>(e =>
        {
            e.ToTable("recurring_skips");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.RecurringRuleId).HasColumnName("recurring_rule_id");
            e.Property(x => x.CompetenceMonth).HasColumnName("competence_month");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<TransactionEntity>(e =>
        {
            e.ToTable("transactions");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Description).HasColumnName("description");
            e.Property(x => x.Type).HasColumnName("type");
            e.Property(x => x.AmountCents).HasColumnName("amount_cents");
            e.Property(x => x.TransactionDate).HasColumnName("transaction_date");
            e.Property(x => x.CompetenceMonth).HasColumnName("competence_month");
            e.Property(x => x.Status).HasColumnName("status");
            e.Property(x => x.CategoryId).HasColumnName("category_id");
            e.Property(x => x.AccountId).HasColumnName("account_id");
            e.Property(x => x.CreditCardId).HasColumnName("credit_card_id");
            e.Property(x => x.InstallmentGroupId).HasColumnName("installment_group_id");
            e.Property(x => x.InstallmentNumber).HasColumnName("installment_number");
            e.Property(x => x.RecurringRuleId).HasColumnName("recurring_rule_id");
            e.Property(x => x.Source).HasColumnName("source");
            e.Property(x => x.Notes).HasColumnName("notes");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<PurchasePlanEntity>(e =>
        {
            e.ToTable("purchase_plans");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Name).HasColumnName("name");
            e.Property(x => x.EstimatedAmountCents).HasColumnName("estimated_amount_cents");
            e.Property(x => x.InstallmentCount).HasColumnName("installment_count");
            e.Property(x => x.CreditCardId).HasColumnName("credit_card_id");
            e.Property(x => x.CategoryId).HasColumnName("category_id");
            e.Property(x => x.PlannedStartMonth).HasColumnName("planned_start_month");
            e.Property(x => x.Priority).HasColumnName("priority");
            e.Property(x => x.IsSimulated).HasColumnName("is_simulated");
            e.Property(x => x.Status).HasColumnName("status");
            e.Property(x => x.Notes).HasColumnName("notes");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<SavingsBoxEntity>(e =>
        {
            e.ToTable("savings_boxes");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Name).HasColumnName("name");
            e.Property(x => x.TargetAmountCents).HasColumnName("target_amount_cents");
            e.Property(x => x.CurrentAmountCents).HasColumnName("current_amount_cents");
            e.Property(x => x.TargetMonth).HasColumnName("target_month");
            e.Property(x => x.Color).HasColumnName("color");
            e.Property(x => x.Notes).HasColumnName("notes");
            e.Property(x => x.IsArchived).HasColumnName("is_archived");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<SavingsBoxMovementEntity>(e =>
        {
            e.ToTable("savings_box_movements");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.BoxId).HasColumnName("box_id");
            e.Property(x => x.Type).HasColumnName("type");
            e.Property(x => x.AmountCents).HasColumnName("amount_cents");
            e.Property(x => x.MovementDate).HasColumnName("movement_date");
            e.Property(x => x.Notes).HasColumnName("notes");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        b.Entity<TelegramStateEntity>(e =>
        {
            e.ToTable("telegram_state");
            e.HasKey(x => x.Key);
            e.Property(x => x.Key).HasColumnName("key");
            e.Property(x => x.Value).HasColumnName("value");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });

        b.Entity<TelegramProcessedMessageEntity>(e =>
        {
            e.ToTable("telegram_processed_messages");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.ChatId).HasColumnName("chat_id");
            e.Property(x => x.MessageId).HasColumnName("message_id");
            e.Property(x => x.UpdateId).HasColumnName("update_id");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });
    }

    public static void InitializeDatabase(FinanceiroDbContext db)
    {
        db.Database.ExecuteSqlRaw("PRAGMA journal_mode = WAL;");
        db.Database.ExecuteSqlRaw("PRAGMA foreign_keys = ON;");

        db.Database.ExecuteSqlRaw("""
            CREATE TABLE IF NOT EXISTS categories (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL,
              type TEXT NOT NULL DEFAULT 'expense',
              color TEXT NOT NULL DEFAULT '#64748b',
              is_default INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS accounts (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL,
              type TEXT NOT NULL DEFAULT 'checking',
              color TEXT NOT NULL DEFAULT '#0ea5e9',
              is_archived INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS credit_cards (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL,
              closing_day INTEGER NOT NULL,
              due_day INTEGER NOT NULL,
              limit_cents INTEGER,
              color TEXT NOT NULL DEFAULT '#8b5cf6',
              is_archived INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS installment_groups (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              description TEXT NOT NULL,
              total_amount_cents INTEGER NOT NULL,
              installment_count INTEGER NOT NULL,
              credit_card_id INTEGER REFERENCES credit_cards(id) ON DELETE SET NULL,
              category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
              purchase_date TEXT NOT NULL,
              first_competence_month TEXT NOT NULL,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS recurring_rules (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              description TEXT NOT NULL,
              type TEXT NOT NULL,
              amount_cents INTEGER NOT NULL,
              frequency TEXT NOT NULL DEFAULT 'monthly',
              day_of_month INTEGER NOT NULL DEFAULT 1,
              category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
              account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
              credit_card_id INTEGER REFERENCES credit_cards(id) ON DELETE SET NULL,
              start_month TEXT NOT NULL,
              end_month TEXT,
              is_active INTEGER NOT NULL DEFAULT 1,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS recurring_skips (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              recurring_rule_id INTEGER NOT NULL REFERENCES recurring_rules(id) ON DELETE CASCADE,
              competence_month TEXT NOT NULL,
              created_at TEXT NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS idx_recurring_skips_rule_month
              ON recurring_skips (recurring_rule_id, competence_month);
            CREATE TABLE IF NOT EXISTS transactions (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              description TEXT NOT NULL,
              type TEXT NOT NULL,
              amount_cents INTEGER NOT NULL,
              transaction_date TEXT NOT NULL,
              competence_month TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'paid',
              category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
              account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
              credit_card_id INTEGER REFERENCES credit_cards(id) ON DELETE SET NULL,
              installment_group_id INTEGER REFERENCES installment_groups(id) ON DELETE CASCADE,
              installment_number INTEGER,
              recurring_rule_id INTEGER REFERENCES recurring_rules(id) ON DELETE SET NULL,
              source TEXT NOT NULL DEFAULT 'manual',
              notes TEXT,
              created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_transactions_competence_month ON transactions (competence_month);
            CREATE INDEX IF NOT EXISTS idx_transactions_credit_card ON transactions (credit_card_id, competence_month);
            CREATE TABLE IF NOT EXISTS purchase_plans (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL,
              estimated_amount_cents INTEGER NOT NULL,
              installment_count INTEGER NOT NULL DEFAULT 1,
              credit_card_id INTEGER REFERENCES credit_cards(id) ON DELETE SET NULL,
              category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
              planned_start_month TEXT NOT NULL,
              priority TEXT NOT NULL DEFAULT 'medium',
              is_simulated INTEGER NOT NULL DEFAULT 1,
              status TEXT NOT NULL DEFAULT 'planned',
              notes TEXT,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS savings_boxes (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL,
              target_amount_cents INTEGER NOT NULL,
              current_amount_cents INTEGER NOT NULL DEFAULT 0,
              target_month TEXT,
              color TEXT NOT NULL DEFAULT '#15803d',
              notes TEXT,
              is_archived INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS savings_box_movements (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              box_id INTEGER NOT NULL REFERENCES savings_boxes(id) ON DELETE CASCADE,
              type TEXT NOT NULL,
              amount_cents INTEGER NOT NULL,
              movement_date TEXT NOT NULL,
              notes TEXT,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS telegram_state (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS telegram_processed_messages (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              chat_id TEXT NOT NULL,
              message_id INTEGER NOT NULL,
              update_id INTEGER NOT NULL,
              created_at TEXT NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS idx_telegram_processed_chat_message
              ON telegram_processed_messages (chat_id, message_id);
        """);

        if (!db.Categories.Any())
        {
            var now = DateTimeOffset.UtcNow.ToString("O");
            db.Categories.AddRange(
                new CategoryEntity { Name = "Salário", Type = "income", Color = "#10b981", IsDefault = 1, CreatedAt = now },
                new CategoryEntity { Name = "Renda Extra", Type = "income", Color = "#14b8a6", IsDefault = 1, CreatedAt = now },
                new CategoryEntity { Name = "Moradia", Type = "expense", Color = "#6366f1", IsDefault = 1, CreatedAt = now },
                new CategoryEntity { Name = "Alimentação", Type = "expense", Color = "#f59e0b", IsDefault = 1, CreatedAt = now },
                new CategoryEntity { Name = "Transporte", Type = "expense", Color = "#3b82f6", IsDefault = 1, CreatedAt = now },
                new CategoryEntity { Name = "Saúde", Type = "expense", Color = "#ef4444", IsDefault = 1, CreatedAt = now },
                new CategoryEntity { Name = "Assinaturas", Type = "expense", Color = "#8b5cf6", IsDefault = 1, CreatedAt = now },
                new CategoryEntity { Name = "Lazer", Type = "expense", Color = "#ec4899", IsDefault = 1, CreatedAt = now },
                new CategoryEntity { Name = "Compras", Type = "expense", Color = "#f97316", IsDefault = 1, CreatedAt = now },
                new CategoryEntity { Name = "Outros", Type = "both", Color = "#64748b", IsDefault = 1, CreatedAt = now });
            db.SaveChanges();
        }
    }
}
