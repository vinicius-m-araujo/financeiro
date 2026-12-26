using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqlitePurchasePlanRepository(FinanceiroDbContext dbContext) : IPurchasePlanRepository
{
    private static PurchasePlanRecord MapToRecord(PurchasePlanEntity entity) =>
        new(entity.Id, entity.Name, entity.EstimatedAmountCents, entity.InstallmentCount, entity.CreditCardId, entity.CategoryId, entity.PlannedStartMonth, entity.Priority, entity.IsSimulated != 0, entity.Status, entity.Notes, entity.CreatedAt);

    public List<PurchasePlanRecord> List() =>
        dbContext.PurchasePlans.AsNoTracking()
            .OrderBy(plan => plan.PlannedStartMonth)
            .ThenByDescending(plan => plan.Id)
            .ToList()
            .Select(MapToRecord)
            .ToList();

    public PurchasePlanRecord? FindById(long id)
    {
        var entity = dbContext.PurchasePlans.AsNoTracking().FirstOrDefault(plan => plan.Id == id);
        return entity is null ? null : MapToRecord(entity);
    }

    public PurchasePlanRecord Create(
        string name,
        long estimatedAmountCents,
        int installmentCount,
        long? creditCardId,
        long? categoryId,
        string plannedStartMonth,
        string priority,
        bool isSimulated,
        string? notes)
    {
        var entity = new PurchasePlanEntity
        {
            Name = name,
            EstimatedAmountCents = estimatedAmountCents,
            InstallmentCount = installmentCount,
            CreditCardId = creditCardId,
            CategoryId = categoryId,
            PlannedStartMonth = plannedStartMonth,
            Priority = priority,
            IsSimulated = isSimulated ? 1 : 0,
            Status = "planned",
            Notes = notes,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        dbContext.PurchasePlans.Add(entity);
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public PurchasePlanRecord? Update(
        long id,
        string? name,
        long? estimatedAmountCents,
        int? installmentCount,
        bool updateCard,
        long? creditCardId,
        bool updateCategory,
        long? categoryId,
        string? plannedStartMonth,
        string? priority,
        bool? isSimulated,
        string? status,
        bool updateNotes,
        string? notes)
    {
        var entity = dbContext.PurchasePlans.FirstOrDefault(plan => plan.Id == id);
        if (entity is null) return null;
        if (name is not null) entity.Name = name;
        if (estimatedAmountCents.HasValue) entity.EstimatedAmountCents = estimatedAmountCents.Value;
        if (installmentCount.HasValue) entity.InstallmentCount = installmentCount.Value;
        if (updateCard) entity.CreditCardId = creditCardId;
        if (updateCategory) entity.CategoryId = categoryId;
        if (plannedStartMonth is not null) entity.PlannedStartMonth = plannedStartMonth;
        if (priority is not null) entity.Priority = priority;
        if (isSimulated.HasValue) entity.IsSimulated = isSimulated.Value ? 1 : 0;
        if (status is not null) entity.Status = status;
        if (updateNotes) entity.Notes = notes;
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public bool Delete(long id)
    {
        var entity = dbContext.PurchasePlans.FirstOrDefault(plan => plan.Id == id);
        if (entity is null) return false;
        dbContext.PurchasePlans.Remove(entity);
        dbContext.SaveChanges();
        return true;
    }
}
