using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteAccountRepository(FinanceiroDbContext dbContext) : IAccountRepository
{
    private static AccountRecord MapToRecord(AccountEntity entity) =>
        new(entity.Id, entity.Name, entity.Type, entity.Color, entity.IsArchived != 0, entity.CreatedAt);

    public List<AccountRecord> List(bool includeArchived = false)
    {
        var query = dbContext.Accounts.AsNoTracking();
        if (!includeArchived) query = query.Where(account => account.IsArchived == 0);
        return query.OrderBy(account => account.Name).ToList().Select(MapToRecord).ToList();
    }

    public AccountRecord? FindById(long id)
    {
        var entity = dbContext.Accounts.AsNoTracking().FirstOrDefault(account => account.Id == id);
        return entity is null ? null : MapToRecord(entity);
    }

    public AccountRecord Create(string name, string type, string color)
    {
        var entity = new AccountEntity
        {
            Name = name,
            Type = type,
            Color = color,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        dbContext.Accounts.Add(entity);
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public AccountRecord? Update(long id, string? name, string? type, string? color, bool? isArchived)
    {
        var entity = dbContext.Accounts.FirstOrDefault(account => account.Id == id);
        if (entity is null) return null;
        if (name is not null) entity.Name = name;
        if (type is not null) entity.Type = type;
        if (color is not null) entity.Color = color;
        if (isArchived.HasValue) entity.IsArchived = isArchived.Value ? 1 : 0;
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public bool Delete(long id)
    {
        var entity = dbContext.Accounts.FirstOrDefault(account => account.Id == id);
        if (entity is null) return false;
        dbContext.Accounts.Remove(entity);
        dbContext.SaveChanges();
        return true;
    }
}
