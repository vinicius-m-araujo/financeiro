namespace Financeiro.Domain;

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
