using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public static class DatabaseInitializer
{
    private const string SchemaSql = """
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
        CREATE TABLE IF NOT EXISTS annual_goals (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          year INTEGER NOT NULL,
          title TEXT NOT NULL,
          owner TEXT NOT NULL DEFAULT 'couple',
          category TEXT NOT NULL DEFAULT 'personal',
          goal_type TEXT NOT NULL DEFAULT 'numeric',
          current_value REAL NOT NULL DEFAULT 0,
          target_value REAL NOT NULL DEFAULT 1,
          initial_value REAL,
          unit TEXT,
          target_date TEXT,
          notes TEXT,
          is_completed INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_annual_goals_year ON annual_goals (year);
        CREATE TABLE IF NOT EXISTS annual_goal_checkins (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          goal_id INTEGER NOT NULL REFERENCES annual_goals(id) ON DELETE CASCADE,
          value REAL NOT NULL,
          checkin_date TEXT NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        """;

    public static void Initialize(FinanceiroDbContext db)
    {
        db.Database.ExecuteSqlRaw("PRAGMA journal_mode = WAL;");
        db.Database.ExecuteSqlRaw("PRAGMA foreign_keys = ON;");
        db.Database.ExecuteSqlRaw(SchemaSql);
        db.Database.ExecuteSqlRaw("""
            DELETE FROM transactions
            WHERE recurring_rule_id IS NOT NULL
              AND id NOT IN (
                SELECT MIN(id)
                FROM transactions
                WHERE recurring_rule_id IS NOT NULL
                GROUP BY recurring_rule_id, competence_month
              );
            """);
        db.Database.ExecuteSqlRaw("""
            CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_recurring_rule_month
              ON transactions (recurring_rule_id, competence_month)
              WHERE recurring_rule_id IS NOT NULL;
            """);
        EnsureAnnualGoalInitialValueColumn(db);
        SeedDefaultCategories(db);
    }

    private static void EnsureAnnualGoalInitialValueColumn(FinanceiroDbContext db)
    {
        var conn = db.Database.GetDbConnection();
        var shouldClose = conn.State != System.Data.ConnectionState.Open;
        if (shouldClose) conn.Open();
        try
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "PRAGMA table_info(annual_goals);";
            using var reader = cmd.ExecuteReader();
            var hasColumn = false;
            while (reader.Read())
            {
                if (string.Equals(reader.GetString(1), "initial_value", StringComparison.OrdinalIgnoreCase))
                {
                    hasColumn = true;
                    break;
                }
            }
            reader.Close();
            if (!hasColumn)
            {
                using var alterCmd = conn.CreateCommand();
                alterCmd.CommandText = "ALTER TABLE annual_goals ADD COLUMN initial_value REAL;";
                alterCmd.ExecuteNonQuery();
            }
        }
        finally
        {
            if (shouldClose) conn.Close();
        }
    }

    private static void SeedDefaultCategories(FinanceiroDbContext db)
    {
        if (db.Categories.Any()) return;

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
