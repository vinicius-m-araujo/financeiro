using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteRecurrenceRepository(FinanceiroDbContext db) : IRecurrenceRepository
{
    private static RecurringRuleRecord Map(RecurringRuleEntity e) =>
        new(e.Id, e.Description, e.Type, e.AmountCents, e.Frequency, e.DayOfMonth, e.CategoryId, e.AccountId, e.CreditCardId, e.StartMonth, e.EndMonth, e.IsActive != 0, e.CreatedAt);

    public List<RecurringRuleRecord> List() =>
        db.RecurringRules.AsNoTracking().OrderBy(r => r.Description).ToList().Select(Map).ToList();

    public RecurringRuleRecord? FindById(long id)
    {
        var e = db.RecurringRules.AsNoTracking().FirstOrDefault(r => r.Id == id);
        return e is null ? null : Map(e);
    }

    public RecurringRuleRecord Create(string description, string type, long amountCents, string frequency, int dayOfMonth, long? categoryId, long? accountId, long? creditCardId, string startMonth, string? endMonth)
    {
        var e = new RecurringRuleEntity
        {
            Description = description,
            Type = type,
            AmountCents = amountCents,
            Frequency = frequency,
            DayOfMonth = dayOfMonth,
            CategoryId = categoryId,
            AccountId = accountId,
            CreditCardId = creditCardId,
            StartMonth = startMonth,
            EndMonth = endMonth,
            IsActive = 1,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        db.RecurringRules.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public RecurringRuleRecord? Update(long id, RecurringRulePatch patch)
    {
        var e = db.RecurringRules.FirstOrDefault(r => r.Id == id);
        if (e is null) return null;
        if (patch.Description is not null) e.Description = patch.Description;
        if (patch.Type is not null) e.Type = patch.Type;
        if (patch.AmountCents.HasValue) e.AmountCents = patch.AmountCents.Value;
        if (patch.Frequency is not null) e.Frequency = patch.Frequency;
        if (patch.DayOfMonth.HasValue) e.DayOfMonth = patch.DayOfMonth.Value;
        if (patch.UpdateCategoryId) e.CategoryId = patch.CategoryId;
        if (patch.UpdateAccountId) e.AccountId = patch.AccountId;
        if (patch.UpdateCreditCardId) e.CreditCardId = patch.CreditCardId;
        if (patch.StartMonth is not null) e.StartMonth = patch.StartMonth;
        if (patch.UpdateEndMonth) e.EndMonth = patch.EndMonth;
        if (patch.IsActive.HasValue) e.IsActive = patch.IsActive.Value ? 1 : 0;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.RecurringRules.FirstOrDefault(r => r.Id == id);
        if (e is null) return false;
        db.RecurringRules.Remove(e);
        db.SaveChanges();
        return true;
    }

    public bool IsSkipped(long ruleId, string competenceMonth) =>
        db.RecurringSkips.AsNoTracking().Any(s => s.RecurringRuleId == ruleId && s.CompetenceMonth == competenceMonth);

    public void MarkSkipped(long ruleId, string competenceMonth)
    {
        if (IsSkipped(ruleId, competenceMonth)) return;
        db.RecurringSkips.Add(new RecurringSkipEntity
        {
            RecurringRuleId = ruleId,
            CompetenceMonth = competenceMonth,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        });
        db.SaveChanges();
    }
}
