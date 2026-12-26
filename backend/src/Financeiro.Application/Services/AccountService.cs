using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class AccountService(IAccountRepository repo)
{
    private static readonly HashSet<string> ValidTypes = ["checking", "wallet", "savings", "other"];

    public List<AccountRecord> List(bool includeArchived = false) => repo.List(includeArchived);

    public AccountRecord Create(string name, string type, string color)
    {
        var trimmed = name.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("O nome da conta é obrigatório.");
        if (!ValidTypes.Contains(type)) throw new ValidationError("Tipo de conta inválido.");
        return repo.Create(trimmed, type, string.IsNullOrWhiteSpace(color) ? "#0ea5e9" : color.Trim());
    }

    public AccountRecord Update(long id, string? name, string? type, string? color, bool? isArchived)
    {
        string? trimmedName = null;
        if (name is not null)
        {
            trimmedName = name.Trim();
            if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome da conta não pode ser vazio.");
        }
        if (type is not null && !ValidTypes.Contains(type)) throw new ValidationError("Tipo de conta inválido.");

        return repo.Update(id, trimmedName, type, color?.Trim(), isArchived)
            ?? throw new NotFoundError("Conta não encontrada.");
    }

    public void Delete(long id)
    {
        if (!repo.Delete(id)) throw new NotFoundError("Conta não encontrada.");
    }
}
