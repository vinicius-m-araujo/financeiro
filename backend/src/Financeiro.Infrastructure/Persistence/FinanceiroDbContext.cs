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
    public DbSet<AnnualGoalEntity> AnnualGoals => Set<AnnualGoalEntity>();
    public DbSet<AnnualGoalCheckinEntity> AnnualGoalCheckins => Set<AnnualGoalCheckinEntity>();
    public DbSet<AppSettingEntity> AppSettings => Set<AppSettingEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<CategoryEntity>(entity =>
        {
            entity.ToTable("categories");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Name).HasColumnName("name");
            entity.Property(row => row.Type).HasColumnName("type");
            entity.Property(row => row.Color).HasColumnName("color");
            entity.Property(row => row.IsDefault).HasColumnName("is_default");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<AccountEntity>(entity =>
        {
            entity.ToTable("accounts");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Name).HasColumnName("name");
            entity.Property(row => row.Type).HasColumnName("type");
            entity.Property(row => row.Color).HasColumnName("color");
            entity.Property(row => row.IsArchived).HasColumnName("is_archived");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<CreditCardEntity>(entity =>
        {
            entity.ToTable("credit_cards");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Name).HasColumnName("name");
            entity.Property(row => row.ClosingDay).HasColumnName("closing_day");
            entity.Property(row => row.DueDay).HasColumnName("due_day");
            entity.Property(row => row.LimitCents).HasColumnName("limit_cents");
            entity.Property(row => row.Color).HasColumnName("color");
            entity.Property(row => row.IsArchived).HasColumnName("is_archived");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<InstallmentGroupEntity>(entity =>
        {
            entity.ToTable("installment_groups");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Description).HasColumnName("description");
            entity.Property(row => row.TotalAmountCents).HasColumnName("total_amount_cents");
            entity.Property(row => row.InstallmentCount).HasColumnName("installment_count");
            entity.Property(row => row.CreditCardId).HasColumnName("credit_card_id");
            entity.Property(row => row.CategoryId).HasColumnName("category_id");
            entity.Property(row => row.PurchaseDate).HasColumnName("purchase_date");
            entity.Property(row => row.FirstCompetenceMonth).HasColumnName("first_competence_month");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<RecurringRuleEntity>(entity =>
        {
            entity.ToTable("recurring_rules");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Description).HasColumnName("description");
            entity.Property(row => row.Type).HasColumnName("type");
            entity.Property(row => row.AmountCents).HasColumnName("amount_cents");
            entity.Property(row => row.Frequency).HasColumnName("frequency");
            entity.Property(row => row.DayOfMonth).HasColumnName("day_of_month");
            entity.Property(row => row.CategoryId).HasColumnName("category_id");
            entity.Property(row => row.AccountId).HasColumnName("account_id");
            entity.Property(row => row.CreditCardId).HasColumnName("credit_card_id");
            entity.Property(row => row.StartMonth).HasColumnName("start_month");
            entity.Property(row => row.EndMonth).HasColumnName("end_month");
            entity.Property(row => row.IsActive).HasColumnName("is_active");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<RecurringSkipEntity>(entity =>
        {
            entity.ToTable("recurring_skips");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.RecurringRuleId).HasColumnName("recurring_rule_id");
            entity.Property(row => row.CompetenceMonth).HasColumnName("competence_month");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<TransactionEntity>(entity =>
        {
            entity.ToTable("transactions");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Description).HasColumnName("description");
            entity.Property(row => row.Type).HasColumnName("type");
            entity.Property(row => row.AmountCents).HasColumnName("amount_cents");
            entity.Property(row => row.TransactionDate).HasColumnName("transaction_date");
            entity.Property(row => row.CompetenceMonth).HasColumnName("competence_month");
            entity.Property(row => row.Status).HasColumnName("status");
            entity.Property(row => row.CategoryId).HasColumnName("category_id");
            entity.Property(row => row.AccountId).HasColumnName("account_id");
            entity.Property(row => row.CreditCardId).HasColumnName("credit_card_id");
            entity.Property(row => row.InstallmentGroupId).HasColumnName("installment_group_id");
            entity.Property(row => row.InstallmentNumber).HasColumnName("installment_number");
            entity.Property(row => row.RecurringRuleId).HasColumnName("recurring_rule_id");
            entity.Property(row => row.Source).HasColumnName("source");
            entity.Property(row => row.Notes).HasColumnName("notes");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<PurchasePlanEntity>(entity =>
        {
            entity.ToTable("purchase_plans");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Name).HasColumnName("name");
            entity.Property(row => row.EstimatedAmountCents).HasColumnName("estimated_amount_cents");
            entity.Property(row => row.InstallmentCount).HasColumnName("installment_count");
            entity.Property(row => row.CreditCardId).HasColumnName("credit_card_id");
            entity.Property(row => row.CategoryId).HasColumnName("category_id");
            entity.Property(row => row.PlannedStartMonth).HasColumnName("planned_start_month");
            entity.Property(row => row.Priority).HasColumnName("priority");
            entity.Property(row => row.IsSimulated).HasColumnName("is_simulated");
            entity.Property(row => row.Status).HasColumnName("status");
            entity.Property(row => row.Notes).HasColumnName("notes");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<SavingsBoxEntity>(entity =>
        {
            entity.ToTable("savings_boxes");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Name).HasColumnName("name");
            entity.Property(row => row.TargetAmountCents).HasColumnName("target_amount_cents");
            entity.Property(row => row.CurrentAmountCents).HasColumnName("current_amount_cents");
            entity.Property(row => row.TargetMonth).HasColumnName("target_month");
            entity.Property(row => row.Color).HasColumnName("color");
            entity.Property(row => row.Notes).HasColumnName("notes");
            entity.Property(row => row.IsArchived).HasColumnName("is_archived");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<SavingsBoxMovementEntity>(entity =>
        {
            entity.ToTable("savings_box_movements");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.BoxId).HasColumnName("box_id");
            entity.Property(row => row.Type).HasColumnName("type");
            entity.Property(row => row.AmountCents).HasColumnName("amount_cents");
            entity.Property(row => row.MovementDate).HasColumnName("movement_date");
            entity.Property(row => row.Notes).HasColumnName("notes");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<TelegramStateEntity>(entity =>
        {
            entity.ToTable("telegram_state");
            entity.HasKey(row => row.Key);
            entity.Property(row => row.Key).HasColumnName("key");
            entity.Property(row => row.Value).HasColumnName("value");
            entity.Property(row => row.UpdatedAt).HasColumnName("updated_at");
        });

        modelBuilder.Entity<TelegramProcessedMessageEntity>(entity =>
        {
            entity.ToTable("telegram_processed_messages");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.ChatId).HasColumnName("chat_id");
            entity.Property(row => row.MessageId).HasColumnName("message_id");
            entity.Property(row => row.UpdateId).HasColumnName("update_id");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<AnnualGoalEntity>(entity =>
        {
            entity.ToTable("annual_goals");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Year).HasColumnName("year");
            entity.Property(row => row.Title).HasColumnName("title");
            entity.Property(row => row.Owner).HasColumnName("owner");
            entity.Property(row => row.Category).HasColumnName("category");
            entity.Property(row => row.GoalType).HasColumnName("goal_type");
            entity.Property(row => row.CurrentValue).HasColumnName("current_value");
            entity.Property(row => row.TargetValue).HasColumnName("target_value");
            entity.Property(row => row.InitialValue).HasColumnName("initial_value");
            entity.Property(row => row.Unit).HasColumnName("unit");
            entity.Property(row => row.TargetDate).HasColumnName("target_date");
            entity.Property(row => row.Notes).HasColumnName("notes");
            entity.Property(row => row.IsCompleted).HasColumnName("is_completed");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<AnnualGoalCheckinEntity>(entity =>
        {
            entity.ToTable("annual_goal_checkins");
            entity.HasKey(row => row.Id);
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.GoalId).HasColumnName("goal_id");
            entity.Property(row => row.Value).HasColumnName("value");
            entity.Property(row => row.CheckinDate).HasColumnName("checkin_date");
            entity.Property(row => row.Notes).HasColumnName("notes");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<AppSettingEntity>(entity =>
        {
            entity.ToTable("app_settings");
            entity.HasKey(row => row.Key);
            entity.Property(row => row.Key).HasColumnName("key");
            entity.Property(row => row.Value).HasColumnName("value");
            entity.Property(row => row.UpdatedAt).HasColumnName("updated_at");
        });
    }

    public static void InitializeDatabase(FinanceiroDbContext dbContext) => DatabaseInitializer.Initialize(dbContext);
}
