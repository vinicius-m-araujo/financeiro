namespace Financeiro.Domain;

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
