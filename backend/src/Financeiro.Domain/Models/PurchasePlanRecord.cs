namespace Financeiro.Domain;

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
