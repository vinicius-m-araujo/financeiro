using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqlitePurchasePlanRepository(FinanceiroDbContext db) : IPurchasePlanRepository
{
    private static PurchasePlanRecord Map(PurchasePlanEntity e) =>
        new(e.Id, e.Name, e.EstimatedAmountCents, e.InstallmentCount, e.CreditCardId, e.CategoryId, e.PlannedStartMonth, e.Priority, e.IsSimulated != 0, e.Status, e.Notes, e.CreatedAt);

    public List<PurchasePlanRecord> List() =>
        db.PurchasePlans.AsNoTracking().OrderBy(p => p.PlannedStartMonth).ThenByDescending(p => p.Id).ToList().Select(Map).ToList();

    public PurchasePlanRecord? FindById(long id)
    {
        var e = db.PurchasePlans.AsNoTracking().FirstOrDefault(p => p.Id == id);
        return e is null ? null : Map(e);
    }

    public PurchasePlanRecord Create(string name, long estimatedAmountCents, int installmentCount, long? creditCardId, long? categoryId, string plannedStartMonth, string priority, bool isSimulated, string? notes)
    {
        var e = new PurchasePlanEntity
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
        db.PurchasePlans.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public PurchasePlanRecord? Update(long id, string? name, long? estimatedAmountCents, int? installmentCount, bool updateCard, long? creditCardId, bool updateCategory, long? categoryId, string? plannedStartMonth, string? priority, bool? isSimulated, string? status, bool updateNotes, string? notes)
    {
        var e = db.PurchasePlans.FirstOrDefault(p => p.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (estimatedAmountCents.HasValue) e.EstimatedAmountCents = estimatedAmountCents.Value;
        if (installmentCount.HasValue) e.InstallmentCount = installmentCount.Value;
        if (updateCard) e.CreditCardId = creditCardId;
        if (updateCategory) e.CategoryId = categoryId;
        if (plannedStartMonth is not null) e.PlannedStartMonth = plannedStartMonth;
        if (priority is not null) e.Priority = priority;
        if (isSimulated.HasValue) e.IsSimulated = isSimulated.Value ? 1 : 0;
        if (status is not null) e.Status = status;
        if (updateNotes) e.Notes = notes;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.PurchasePlans.FirstOrDefault(p => p.Id == id);
        if (e is null) return false;
        db.PurchasePlans.Remove(e);
        db.SaveChanges();
        return true;
    }
}
