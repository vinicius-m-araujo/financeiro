namespace Financeiro.Domain;

public sealed record AccountRecord(
    long Id,
    string Name,
    string Type,
    string Color,
    bool IsArchived,
    string CreatedAt);
