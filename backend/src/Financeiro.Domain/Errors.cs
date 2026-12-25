namespace Financeiro.Domain;

public abstract class DomainError(string message, int statusCode, string code) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
    public string Code { get; } = code;
}

public sealed class ValidationError(string message) : DomainError(message, 400, "VALIDATION_ERROR");

public sealed class NotFoundError(string message) : DomainError(message, 404, "NOT_FOUND");

public sealed class ConflictError(string message) : DomainError(message, 409, "CONFLICT");
