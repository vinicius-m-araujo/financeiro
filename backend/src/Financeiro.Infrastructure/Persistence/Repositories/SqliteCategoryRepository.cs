using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteCategoryRepository(FinanceiroDbContext db) : ICategoryRepository
{
    private static CategoryRecord Map(CategoryEntity e) =>
        new(e.Id, e.Name, e.Type, e.Color, e.IsDefault != 0, e.CreatedAt);

    public List<CategoryRecord> List() =>
        db.Categories.AsNoTracking().OrderBy(c => c.Name).ToList().Select(Map).ToList();

    public CategoryRecord? FindById(long id)
    {
        var e = db.Categories.AsNoTracking().FirstOrDefault(c => c.Id == id);
        return e is null ? null : Map(e);
    }

    public int Count() => db.Categories.Count();

    public CategoryRecord Create(string name, string type, string color, bool isDefault = false)
    {
        var e = new CategoryEntity
        {
            Name = name,
            Type = type,
            Color = color,
            IsDefault = isDefault ? 1 : 0,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        db.Categories.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public CategoryRecord? Update(long id, string? name, string? type, string? color)
    {
        var e = db.Categories.FirstOrDefault(c => c.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (type is not null) e.Type = type;
        if (color is not null) e.Color = color;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.Categories.FirstOrDefault(c => c.Id == id);
        if (e is null) return false;
        db.Categories.Remove(e);
        db.SaveChanges();
        return true;
    }
}
