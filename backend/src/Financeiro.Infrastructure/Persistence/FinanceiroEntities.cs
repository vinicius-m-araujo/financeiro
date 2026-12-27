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

public sealed class AnnualGoalEntity
{
    public long Id { get; set; }
    public int Year { get; set; }
    public string Title { get; set; } = "";
    public string Owner { get; set; } = "couple";
    public string Category { get; set; } = "personal";
    public string GoalType { get; set; } = "numeric";
    public double CurrentValue { get; set; }
    public double TargetValue { get; set; } = 1;
    public double? InitialValue { get; set; }
    public string? Unit { get; set; }
    public string? TargetDate { get; set; }
    public string? Notes { get; set; }
    public int IsCompleted { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class AnnualGoalCheckinEntity
{
    public long Id { get; set; }
    public long GoalId { get; set; }
    public double Value { get; set; }
    public string CheckinDate { get; set; } = "";
    public string? Notes { get; set; }
    public string CreatedAt { get; set; } = "";
}

public sealed class AppSettingEntity
{
    public string Key { get; set; } = "";
    public string Value { get; set; } = "";
    public string UpdatedAt { get; set; } = "";
}
