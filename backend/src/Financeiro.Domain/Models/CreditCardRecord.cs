namespace Financeiro.Domain;

public sealed record CreditCardRecord(
    long Id,
    string Name,
    int ClosingDay,
    int DueDay,
    long? LimitCents,
    string Color,
    bool IsArchived,
    string CreatedAt);
