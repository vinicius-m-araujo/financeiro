using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class RecurrenceService(
    IRecurrenceRepository recurrenceRepository,
    ITransactionRepository transactionRepository,
    ICategoryReader categoryReader,
    IAccountReader accountReader,
    ICreditCardReader creditCardReader) : IRecurrenceMaterializer
{
    private static readonly Lock MaterializationLock = new();

    public List<RecurringRuleRecord> List() => recurrenceRepository.List();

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
        string? endMonth = null,
        string initialStatus = "pending")
    {
        var trimmedDescription = description.Trim();
        if (string.IsNullOrEmpty(trimmedDescription)) throw new ValidationError("A descrição da recorrência é obrigatória.");
        Money.AssertPositiveCents(amountCents, "amountCents");
        if (dayOfMonth < 1 || dayOfMonth > 31) throw new ValidationError("O dia do mês deve estar entre 1 e 31.");
        Dates.AssertMonthKey(startMonth, "startMonth");
        if (!string.IsNullOrEmpty(endMonth))
        {
            Dates.AssertMonthKey(endMonth, "endMonth");
            if (Dates.CompareMonths(endMonth, startMonth) < 0)
                throw new ValidationError("O mês final não pode ser anterior ao mês inicial.");
        }

        ReferenceValidator.EnsureCategoryExists(categoryReader, categoryId);
        ReferenceValidator.EnsureAccountExists(accountReader, accountId);
        ReferenceValidator.EnsureCreditCardExists(creditCardReader, creditCardId);

        var createdRule = recurrenceRepository.Create(
            trimmedDescription, type, amountCents, frequency, dayOfMonth, categoryId, accountId, creditCardId, startMonth, endMonth);
        MaterializeSingleRule(createdRule, startMonth, initialStatus);
        return createdRule;
    }

    public RecurringRuleRecord Update(long id, RecurringRulePatch patch)
    {
        var existingRule = recurrenceRepository.FindById(id) ?? throw new NotFoundError("Recorrência não encontrada.");
        if (patch.Description is not null && string.IsNullOrWhiteSpace(patch.Description))
            throw new ValidationError("A descrição não pode ser vazia.");
        if (patch.AmountCents.HasValue) Money.AssertPositiveCents(patch.AmountCents.Value, "amountCents");
        if (patch.DayOfMonth is < 1 or > 31) throw new ValidationError("O dia do mês deve estar entre 1 e 31.");
        if (patch.StartMonth is not null) Dates.AssertMonthKey(patch.StartMonth, "startMonth");
        if (patch.UpdateEndMonth && !string.IsNullOrEmpty(patch.EndMonth)) Dates.AssertMonthKey(patch.EndMonth, "endMonth");

        if (patch.UpdateCategoryId) ReferenceValidator.EnsureCategoryExists(categoryReader, patch.CategoryId);
        if (patch.UpdateAccountId) ReferenceValidator.EnsureAccountExists(accountReader, patch.AccountId);
        if (patch.UpdateCreditCardId) ReferenceValidator.EnsureCreditCardExists(creditCardReader, patch.CreditCardId);

        var sanitizedPatch = patch with { Description = patch.Description?.Trim() };
        var updatedRule = recurrenceRepository.Update(id, sanitizedPatch) ?? throw new NotFoundError("Recorrência não encontrada.");
        transactionRepository.UpdatePendingByRecurringRule(id, existingRule.StartMonth, sanitizedPatch);
        return updatedRule;
    }

    public void Delete(long id)
    {
        if (!recurrenceRepository.Delete(id)) throw new NotFoundError("Recorrência não encontrada.");
    }

    public List<TransactionRecord> MaterializeMonth(string month)
    {
        Dates.AssertMonthKey(month, "month");
        lock (MaterializationLock)
        {
            var createdTransactions = new List<TransactionRecord>();
            foreach (var rule in recurrenceRepository.List())
            {
                var transaction = MaterializeSingleRule(rule, month, "pending");
                if (transaction is not null) createdTransactions.Add(transaction);
            }
            return createdTransactions;
        }
    }

    public void EnsureMonthMaterialized(string month) => MaterializeMonth(month);

    private TransactionRecord? MaterializeSingleRule(RecurringRuleRecord rule, string month, string initialStatus)
    {
        if (!RecurrenceLogic.DoesRuleApplyToMonth(rule, month)) return null;
        if (recurrenceRepository.IsSkipped(rule.Id, month)) return null;
        if (transactionRepository.FindByRecurringRuleAndMonth(rule.Id, month) is not null) return null;

        return transactionRepository.Create(new CreateTransactionData(
            Description: rule.Description,
            Type: rule.Type,
            AmountCents: rule.AmountCents,
            TransactionDate: Dates.BuildDateInMonth(month, rule.DayOfMonth),
            CompetenceMonth: month,
            Status: initialStatus,
            CategoryId: rule.CategoryId,
            AccountId: rule.AccountId,
            CreditCardId: rule.CreditCardId,
            RecurringRuleId: rule.Id,
            Source: "recurring"));
    }
}
