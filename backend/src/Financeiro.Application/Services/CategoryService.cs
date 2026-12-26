using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class CategoryService(ICategoryRepository categoryRepository)
{
    private static readonly HashSet<string> ValidTypes = ["income", "expense", "both"];

    public List<CategoryRecord> List() => categoryRepository.List();

    public CategoryRecord Create(string name, string type, string color)
    {
        var trimmedName = name.Trim();
        if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome da categoria é obrigatório.");
        if (!ValidTypes.Contains(type)) throw new ValidationError("Tipo de categoria inválido.");
        var resolvedColor = string.IsNullOrWhiteSpace(color) ? "#64748b" : color.Trim();
        return categoryRepository.Create(trimmedName, type, resolvedColor);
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

        return categoryRepository.Update(id, trimmedName, type, color?.Trim())
            ?? throw new NotFoundError("Categoria não encontrada.");
    }

    public void Delete(long id)
    {
        if (!categoryRepository.Delete(id)) throw new NotFoundError("Categoria não encontrada.");
    }
}
