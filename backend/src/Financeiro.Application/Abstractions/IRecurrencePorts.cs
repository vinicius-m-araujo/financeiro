using Financeiro.Domain;

namespace Financeiro.Application;

public sealed record RecurringRulePatch(
    string? Description = null,
    string? Type = null,
    long? AmountCents = null,
    string? Frequency = null,
    int? DayOfMonth = null,
    bool UpdateCategoryId = false,
    long? CategoryId = null,
    bool UpdateAccountId = false,
    long? AccountId = null,
    bool UpdateCreditCardId = false,
    long? CreditCardId = null,
    string? StartMonth = null,
    bool UpdateEndMonth = false,
    string? EndMonth = null,
    bool? IsActive = null);

public interface IRecurrenceSkipReader
{
    bool IsSkipped(long ruleId, string competenceMonth);
}

public interface IRecurrenceSkipRecorder
{
    void MarkSkipped(long ruleId, string competenceMonth);
}

public interface IRecurrenceRuleUpdater
{
    RecurringRuleRecord? Update(long id, RecurringRulePatch patch);
}

public interface IRecurrenceMaterializer
{
    void EnsureMonthMaterialized(string month);
}

public interface IRecurrenceRepository : IRecurrenceSkipReader, IRecurrenceSkipRecorder, IRecurrenceRuleUpdater
{
    List<RecurringRuleRecord> List();
    RecurringRuleRecord? FindById(long id);
    RecurringRuleRecord Create(
        string description,
        string type,
        long amountCents,
        string frequency,
        int dayOfMonth,
        long? categoryId,
        long? accountId,
        long? creditCardId,
        string startMonth,
        string? endMonth);
    bool Delete(long id);
}
