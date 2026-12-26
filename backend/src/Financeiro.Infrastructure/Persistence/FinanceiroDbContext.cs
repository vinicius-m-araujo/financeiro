using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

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

    public static void InitializeDatabase(FinanceiroDbContext db) => DatabaseInitializer.Initialize(db);
}
