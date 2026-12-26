using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class CategoryService(ICategoryRepository repo)
{
    private static readonly HashSet<string> ValidTypes = ["income", "expense", "both"];

    public List<CategoryRecord> List() => repo.List();

    public CategoryRecord Create(string name, string type, string color)
    {
        var trimmed = name.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("O nome da categoria é obrigatório.");
        if (!ValidTypes.Contains(type)) throw new ValidationError("Tipo de categoria inválido.");
        return repo.Create(trimmed, type, string.IsNullOrWhiteSpace(color) ? "#64748b" : color.Trim());
    }

    public CategoryRecord Update(long id, string? name, string? type, string? color)
    {
        string? trimmedName = null;
        if (name is not null)
        {
            trimmedName = name.Trim();
            if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome da categoria não pode ser vazio.");
        }
        if (type is not null && !ValidTypes.Contains(type)) throw new ValidationError("Tipo de categoria inválido.");

        return repo.Update(id, trimmedName, type, color?.Trim())
            ?? throw new NotFoundError("Categoria não encontrada.");
    }

    public void Delete(long id)
    {
        if (!repo.Delete(id)) throw new NotFoundError("Categoria não encontrada.");
    }
}
