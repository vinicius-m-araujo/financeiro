namespace Financeiro.Domain;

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
