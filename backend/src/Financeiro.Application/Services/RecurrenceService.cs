using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class RecurrenceService(
    IRecurrenceRepository repo,
    ITransactionRepository txRepo,
    ICategoryReader categoryReader,
    IAccountReader accountReader,
    ICreditCardReader cardReader) : IRecurrenceMaterializer
{
    public List<RecurringRuleRecord> List() => repo.List();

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
        var trimmed = description.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("A descrição da recorrência é obrigatória.");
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
        ReferenceValidator.EnsureCreditCardExists(cardReader, creditCardId);

        var created = repo.Create(trimmed, type, amountCents, frequency, dayOfMonth, categoryId, accountId, creditCardId, startMonth, endMonth);
        MaterializeSingle(created, startMonth, initialStatus);
        return created;
    }

    public RecurringRuleRecord Update(long id, RecurringRulePatch patch)
    {
        var existing = repo.FindById(id) ?? throw new NotFoundError("Recorrência não encontrada.");
        if (patch.Description is not null && string.IsNullOrWhiteSpace(patch.Description))
            throw new ValidationError("A descrição não pode ser vazia.");
        if (patch.AmountCents.HasValue) Money.AssertPositiveCents(patch.AmountCents.Value, "amountCents");
        if (patch.DayOfMonth is < 1 or > 31) throw new ValidationError("O dia do mês deve estar entre 1 e 31.");
        if (patch.StartMonth is not null) Dates.AssertMonthKey(patch.StartMonth, "startMonth");
        if (patch.UpdateEndMonth && !string.IsNullOrEmpty(patch.EndMonth)) Dates.AssertMonthKey(patch.EndMonth, "endMonth");

        if (patch.UpdateCategoryId) ReferenceValidator.EnsureCategoryExists(categoryReader, patch.CategoryId);
        if (patch.UpdateAccountId) ReferenceValidator.EnsureAccountExists(accountReader, patch.AccountId);
        if (patch.UpdateCreditCardId) ReferenceValidator.EnsureCreditCardExists(cardReader, patch.CreditCardId);

        var cleanPatch = patch with { Description = patch.Description?.Trim() };
        var updated = repo.Update(id, cleanPatch) ?? throw new NotFoundError("Recorrência não encontrada.");
        txRepo.UpdatePendingByRecurringRule(id, existing.StartMonth, cleanPatch);
        return updated;
    }

    public void Delete(long id)
    {
        if (!repo.Delete(id)) throw new NotFoundError("Recorrência não encontrada.");
    }

    public List<TransactionRecord> MaterializeMonth(string month)
    {
        Dates.AssertMonthKey(month, "month");
        var created = new List<TransactionRecord>();
        foreach (var rule in repo.List())
        {
            var tx = MaterializeSingle(rule, month, "pending");
            if (tx is not null) created.Add(tx);
        }
        return created;
    }

    public void EnsureMonthMaterialized(string month) => MaterializeMonth(month);

    private TransactionRecord? MaterializeSingle(RecurringRuleRecord rule, string month, string initialStatus)
    {
        if (!RecurrenceLogic.DoesRuleApplyToMonth(rule, month)) return null;
        if (repo.IsSkipped(rule.Id, month)) return null;
        if (txRepo.FindByRecurringRuleAndMonth(rule.Id, month) is not null) return null;

        return txRepo.Create(new CreateTransactionData(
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
