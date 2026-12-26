using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteCreditCardRepository(FinanceiroDbContext db) : ICreditCardRepository
{
    private static CreditCardRecord Map(CreditCardEntity e) =>
        new(e.Id, e.Name, e.ClosingDay, e.DueDay, e.LimitCents, e.Color, e.IsArchived != 0, e.CreatedAt);

    public List<CreditCardRecord> List(bool includeArchived = false)
    {
        var q = db.CreditCards.AsNoTracking();
        if (!includeArchived) q = q.Where(c => c.IsArchived == 0);
        return q.OrderBy(c => c.Name).ToList().Select(Map).ToList();
    }

    public CreditCardRecord? FindById(long id)
    {
        var e = db.CreditCards.AsNoTracking().FirstOrDefault(c => c.Id == id);
        return e is null ? null : Map(e);
    }

    public CreditCardRecord Create(string name, int closingDay, int dueDay, long? limitCents, string color)
    {
        var e = new CreditCardEntity
        {
            Name = name,
            ClosingDay = closingDay,
            DueDay = dueDay,
            LimitCents = limitCents,
            Color = color,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        db.CreditCards.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public CreditCardRecord? Update(long id, string? name, int? closingDay, int? dueDay, long? limitCents, bool updateLimit, string? color, bool? isArchived)
    {
        var e = db.CreditCards.FirstOrDefault(c => c.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (closingDay.HasValue) e.ClosingDay = closingDay.Value;
        if (dueDay.HasValue) e.DueDay = dueDay.Value;
        if (updateLimit) e.LimitCents = limitCents;
        if (color is not null) e.Color = color;
        if (isArchived.HasValue) e.IsArchived = isArchived.Value ? 1 : 0;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.CreditCards.FirstOrDefault(c => c.Id == id);
        if (e is null) return false;
        db.CreditCards.Remove(e);
        db.SaveChanges();
        return true;
    }
}
