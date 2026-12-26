namespace Financeiro.Domain;

public abstract class DomainError(string message, string code) : Exception(message)
{
    public string Code { get; } = code;
}

public sealed class ValidationError(string message) : DomainError(message, "VALIDATION_ERROR");

public sealed class NotFoundError(string message) : DomainError(message, "NOT_FOUND");

public sealed class ConflictError(string message) : DomainError(message, "CONFLICT");
