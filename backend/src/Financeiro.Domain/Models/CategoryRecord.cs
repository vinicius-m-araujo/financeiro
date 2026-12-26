namespace Financeiro.Domain;

public sealed record CategoryRecord(
    long Id,
    string Name,
    string Type,
    string Color,
    bool IsDefault,
    string CreatedAt);
