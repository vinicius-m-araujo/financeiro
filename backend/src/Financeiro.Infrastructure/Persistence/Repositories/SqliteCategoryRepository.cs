using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteCategoryRepository(FinanceiroDbContext dbContext) : ICategoryRepository
{
    private static CategoryRecord MapToRecord(CategoryEntity entity) =>
        new(entity.Id, entity.Name, entity.Type, entity.Color, entity.IsDefault != 0, entity.CreatedAt);

    public List<CategoryRecord> List() =>
        dbContext.Categories.AsNoTracking()
            .OrderBy(category => category.Name)
            .ToList()
            .Select(MapToRecord)
            .ToList();

    public CategoryRecord? FindById(long id)
    {
        var entity = dbContext.Categories.AsNoTracking().FirstOrDefault(category => category.Id == id);
        return entity is null ? null : MapToRecord(entity);
    }

    public int Count() => dbContext.Categories.Count();

    public CategoryRecord Create(string name, string type, string color, bool isDefault = false)
    {
        var entity = new CategoryEntity
        {
            Name = name,
            Type = type,
            Color = color,
            IsDefault = isDefault ? 1 : 0,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        dbContext.Categories.Add(entity);
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public CategoryRecord? Update(long id, string? name, string? type, string? color)
    {
        var entity = dbContext.Categories.FirstOrDefault(category => category.Id == id);
        if (entity is null) return null;
        if (name is not null) entity.Name = name;
        if (type is not null) entity.Type = type;
        if (color is not null) entity.Color = color;
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public bool Delete(long id)
    {
        var entity = dbContext.Categories.FirstOrDefault(category => category.Id == id);
        if (entity is null) return false;
        dbContext.Categories.Remove(entity);
        dbContext.SaveChanges();
        return true;
    }
}
