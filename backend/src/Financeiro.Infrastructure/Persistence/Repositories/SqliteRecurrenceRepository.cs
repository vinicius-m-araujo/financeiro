using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteRecurrenceRepository(FinanceiroDbContext dbContext) : IRecurrenceRepository
{
    private static RecurringRuleRecord MapToRecord(RecurringRuleEntity entity) =>
        new(entity.Id, entity.Description, entity.Type, entity.AmountCents, entity.Frequency, entity.DayOfMonth, entity.CategoryId, entity.AccountId, entity.CreditCardId, entity.StartMonth, entity.EndMonth, entity.IsActive != 0, entity.CreatedAt);

    public List<RecurringRuleRecord> List() =>
        dbContext.RecurringRules.AsNoTracking()
            .OrderBy(rule => rule.Description)
            .ToList()
            .Select(MapToRecord)
            .ToList();

    public RecurringRuleRecord? FindById(long id)
    {
        var entity = dbContext.RecurringRules.AsNoTracking().FirstOrDefault(rule => rule.Id == id);
        return entity is null ? null : MapToRecord(entity);
    }

    public RecurringRuleRecord Create(
        string description,
        string type,
        long amountCents,
        string frequency,
        int dayOfMonth,
        long? categoryId,
        long? accountId,
        long? creditCardId,
        string startMonth,
        string? endMonth)
    {
        var entity = new RecurringRuleEntity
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
        dbContext.RecurringRules.Add(entity);
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public RecurringRuleRecord? Update(long id, RecurringRulePatch patch)
    {
        var entity = dbContext.RecurringRules.FirstOrDefault(rule => rule.Id == id);
        if (entity is null) return null;
        if (patch.Description is not null) entity.Description = patch.Description;
        if (patch.Type is not null) entity.Type = patch.Type;
        if (patch.AmountCents.HasValue) entity.AmountCents = patch.AmountCents.Value;
        if (patch.Frequency is not null) entity.Frequency = patch.Frequency;
        if (patch.DayOfMonth.HasValue) entity.DayOfMonth = patch.DayOfMonth.Value;
        if (patch.UpdateCategoryId) entity.CategoryId = patch.CategoryId;
        if (patch.UpdateAccountId) entity.AccountId = patch.AccountId;
        if (patch.UpdateCreditCardId) entity.CreditCardId = patch.CreditCardId;
        if (patch.StartMonth is not null) entity.StartMonth = patch.StartMonth;
        if (patch.UpdateEndMonth) entity.EndMonth = patch.EndMonth;
        if (patch.IsActive.HasValue) entity.IsActive = patch.IsActive.Value ? 1 : 0;
        dbContext.SaveChanges();
        return MapToRecord(entity);
    }

    public bool Delete(long id)
    {
        var entity = dbContext.RecurringRules.FirstOrDefault(rule => rule.Id == id);
        if (entity is null) return false;
        dbContext.RecurringRules.Remove(entity);
        dbContext.SaveChanges();
        return true;
    }

    public bool IsSkipped(long ruleId, string competenceMonth) =>
        dbContext.RecurringSkips.AsNoTracking()
            .Any(skip => skip.RecurringRuleId == ruleId && skip.CompetenceMonth == competenceMonth);

    public void MarkSkipped(long ruleId, string competenceMonth)
    {
        if (IsSkipped(ruleId, competenceMonth)) return;
        dbContext.RecurringSkips.Add(new RecurringSkipEntity
        {
            RecurringRuleId = ruleId,
            CompetenceMonth = competenceMonth,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        });
        dbContext.SaveChanges();
    }
}
