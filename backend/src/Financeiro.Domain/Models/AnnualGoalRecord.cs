namespace Financeiro.Domain;

public sealed record AnnualGoalRecord(
    long Id,
    int Year,
    string Title,
    string Owner,
    string Category,
    string GoalType,
    double CurrentValue,
    double TargetValue,
    string? Unit,
    string? TargetDate,
    string? Notes,
    bool IsCompleted,
    string CreatedAt,
    double? InitialValue = null);

public sealed record AnnualGoalCheckinRecord(
    long Id,
    long GoalId,
    double Value,
    string CheckinDate,
    string? Notes,
    string CreatedAt);

public sealed record AnnualGoalSummary(
    long Id,
    int Year,
    string Title,
    string Owner,
    string Category,
    string GoalType,
    double CurrentValue,
    double TargetValue,
    string? Unit,
    string? TargetDate,
    string? Notes,
    bool IsCompleted,
    string CreatedAt,
    int ProgressPercent,
    double? InitialValue = null);
