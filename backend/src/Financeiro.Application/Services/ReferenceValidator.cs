using Financeiro.Domain;

namespace Financeiro.Application;

public static class ReferenceValidator
{
    public static void EnsureCategoryExists(ICategoryReader? reader, long? categoryId, string message = "Categoria informada não encontrada.")
    {
        if (categoryId.HasValue && reader is not null && reader.FindById(categoryId.Value) is null)
            throw new NotFoundError(message);
    }

    public static void EnsureAccountExists(IAccountReader? reader, long? accountId, string message = "Conta informada não encontrada.")
    {
        if (accountId.HasValue && reader is not null && reader.FindById(accountId.Value) is null)
            throw new NotFoundError(message);
    }

    public static CreditCardRecord? EnsureCreditCardExists(ICreditCardReader? reader, long? creditCardId, string message = "Cartão informado não encontrado.")
    {
        if (!creditCardId.HasValue || reader is null) return null;
        return reader.FindById(creditCardId.Value) ?? throw new NotFoundError(message);
    }
}
