namespace Financeiro.Domain;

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
