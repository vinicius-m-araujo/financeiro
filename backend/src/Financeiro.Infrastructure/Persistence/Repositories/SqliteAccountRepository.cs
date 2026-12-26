using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteAccountRepository(FinanceiroDbContext db) : IAccountRepository
{
    private static AccountRecord Map(AccountEntity e) =>
        new(e.Id, e.Name, e.Type, e.Color, e.IsArchived != 0, e.CreatedAt);

    public List<AccountRecord> List(bool includeArchived = false)
    {
        var q = db.Accounts.AsNoTracking();
        if (!includeArchived) q = q.Where(a => a.IsArchived == 0);
        return q.OrderBy(a => a.Name).ToList().Select(Map).ToList();
    }

    public AccountRecord? FindById(long id)
    {
        var e = db.Accounts.AsNoTracking().FirstOrDefault(a => a.Id == id);
        return e is null ? null : Map(e);
    }

    public AccountRecord Create(string name, string type, string color)
    {
        var e = new AccountEntity
        {
            Name = name,
            Type = type,
            Color = color,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        db.Accounts.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public AccountRecord? Update(long id, string? name, string? type, string? color, bool? isArchived)
    {
        var e = db.Accounts.FirstOrDefault(a => a.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (type is not null) e.Type = type;
        if (color is not null) e.Color = color;
        if (isArchived.HasValue) e.IsArchived = isArchived.Value ? 1 : 0;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.Accounts.FirstOrDefault(a => a.Id == id);
        if (e is null) return false;
        db.Accounts.Remove(e);
        db.SaveChanges();
        return true;
    }
}
