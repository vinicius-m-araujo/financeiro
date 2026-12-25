namespace Financeiro.Domain;

public sealed record CategoryRecord(
    long Id,
    string Name,
    string Type,
    string Color,
    bool IsDefault,
    string CreatedAt);

public sealed record AccountRecord(
    long Id,
    string Name,
    string Type,
    string Color,
    bool IsArchived,
    string CreatedAt);

public sealed record CreditCardRecord(
    long Id,
    string Name,
    int ClosingDay,
    int DueDay,
    long? LimitCents,
    string Color,
    bool IsArchived,
    string CreatedAt);

public sealed record InstallmentGroupRecord(
    long Id,
    string Description,
    long TotalAmountCents,
    int InstallmentCount,
    long? CreditCardId,
    long? CategoryId,
    string PurchaseDate,
    string FirstCompetenceMonth,
    string CreatedAt);

public sealed record RecurringRuleRecord(
    long Id,
    string Description,
    string Type,
    long AmountCents,
    string Frequency,
    int DayOfMonth,
    long? CategoryId,
    long? AccountId,
    long? CreditCardId,
    string StartMonth,
    string? EndMonth,
    bool IsActive,
    string CreatedAt);

public sealed record TransactionRecord(
    long Id,
    string Description,
    string Type,
    long AmountCents,
    string TransactionDate,
    string CompetenceMonth,
    string Status,
    long? CategoryId,
    long? AccountId,
    long? CreditCardId,
    long? InstallmentGroupId,
    int? InstallmentNumber,
    int? InstallmentCount,
    long? RecurringRuleId,
    string Source,
    string? Notes,
    string CreatedAt);

public sealed record PurchasePlanRecord(
    long Id,
    string Name,
    long EstimatedAmountCents,
    int InstallmentCount,
    long? CreditCardId,
    long? CategoryId,
    string PlannedStartMonth,
    string Priority,
    bool IsSimulated,
    string Status,
    string? Notes,
    string CreatedAt);

public sealed record MonthlySummary(
    long RealizedIncomeCents,
    long ProjectedIncomeCents,
    long RealizedExpenseCents,
    long ProjectedExpenseCents,
    long RealizedBalanceCents,
    long ProjectedBalanceCents);

public sealed record SavingsBoxRecord(
    long Id,
    string Name,
    long TargetAmountCents,
    long CurrentAmountCents,
    string? TargetMonth,
    string Color,
    string? Notes,
    bool IsArchived,
    string CreatedAt);

public sealed record SavingsBoxMovementRecord(
    long Id,
    long BoxId,
    string Type,
    long AmountCents,
    string MovementDate,
    string? Notes,
    string CreatedAt);

public sealed record SavingsBoxSummary(
    long Id,
    string Name,
    long TargetAmountCents,
    long CurrentAmountCents,
    string? TargetMonth,
    string Color,
    string? Notes,
    bool IsArchived,
    string CreatedAt,
    long RemainingCents,
    int ProgressPercent,
    long? MonthlySuggestedCents);
