using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteCreditCardRepository(FinanceiroDbContext dbContext) : ICreditCardRepository
{
    private static CreditCardRecord MapToRecord(CreditCardEntity entity) =>
        new(entity.Id, entity.Name, entity.ClosingDay, entity.DueDay, entity.LimitCents, entity.Color, entity.IsArchived != 0, entity.CreatedAt);

    public List<CreditCardRecord> List(bool includeArchived = false)
    {
        var query = dbContext.CreditCards.AsNoTracking();
        if (!includeArchived) query = query.Where(card => card.IsArchived == 0);
        return query.OrderBy(card => card.Name).ToList().Select(MapToRecord).ToList();
    }

    public CreditCardRecord? FindById(long id)
    {
        var entity = dbContext.CreditCards.AsNoTracking().FirstOrDefault(card => card.Id == id);
        return entity is null ? null : MapToRecord(entity);
    }

    public CreditCardRecord Create(string name, int closingDay, int dueDay, long? limitCents, string color)
    {
        var entity = new CreditCardEntity
        {
            Name = name,
            ClosingDay = closingDay,
            DueDay = dueDay,
            LimitCents = limitCents,
            Color = color,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        dbContext.CreditCards.Add(entity);
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public CreditCardRecord? Update(long id, string? name, int? closingDay, int? dueDay, long? limitCents, bool updateLimit, string? color, bool? isArchived)
    {
        var entity = dbContext.CreditCards.FirstOrDefault(card => card.Id == id);
        if (entity is null) return null;
        if (name is not null) entity.Name = name;
        if (closingDay.HasValue) entity.ClosingDay = closingDay.Value;
        if (dueDay.HasValue) entity.DueDay = dueDay.Value;
        if (updateLimit) entity.LimitCents = limitCents;
        if (color is not null) entity.Color = color;
        if (isArchived.HasValue) entity.IsArchived = isArchived.Value ? 1 : 0;
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public bool Delete(long id)
    {
        var entity = dbContext.CreditCards.FirstOrDefault(card => card.Id == id);
        if (entity is null) return false;
        dbContext.CreditCards.Remove(entity);
        dbContext.SaveChanges();
        return true;
    }
}
