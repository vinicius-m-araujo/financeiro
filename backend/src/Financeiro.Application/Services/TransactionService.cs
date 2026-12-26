using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class TransactionService(
    ITransactionRepository repo,
    ICategoryReader categoryReader,
    IAccountReader accountReader,
    ICreditCardReader? cardReader = null,
    IRecurrenceMaterializer? recurrenceMaterializer = null,
    IRecurrenceSkipRecorder? skipRecorder = null,
    IRecurrenceRuleUpdater? ruleUpdater = null)
{
    public List<TransactionRecord> List(TransactionFilter filter)
    {
        Dates.AssertMonthKey(filter.Month, "month");
        recurrenceMaterializer?.EnsureMonthMaterialized(filter.Month);
        return repo.ListByFilter(filter);
    }

    public TransactionRecord Create(
        string description,
        string type,
        long amountCents,
        string transactionDate,
        string status,
        string? competenceMonth = null,
        long? categoryId = null,
        long? accountId = null,
        long? creditCardId = null,
        string source = "manual",
        string? notes = null)
    {
        var trimmed = description.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("A descrição do lançamento é obrigatória.");
        Money.AssertPositiveCents(amountCents, "amountCents");
        Dates.AssertDateKey(transactionDate, "transactionDate");

        ReferenceValidator.EnsureCategoryExists(categoryReader, categoryId);
        ReferenceValidator.EnsureAccountExists(accountReader, accountId);
        var card = ReferenceValidator.EnsureCreditCardExists(cardReader, creditCardId);

        var resolvedMonth = !string.IsNullOrWhiteSpace(competenceMonth)
            ? Dates.AssertMonthKey(competenceMonth, "competenceMonth")
            : card is not null
                ? CreditCardLogic.CalculateInvoiceMonth(transactionDate, card.ClosingDay)
                : Dates.MonthKeyFromDate(transactionDate);

        return repo.Create(new CreateTransactionData(
            Description: trimmed,
            Type: type,
            AmountCents: amountCents,
            TransactionDate: transactionDate,
            CompetenceMonth: resolvedMonth,
            Status: status,
            CategoryId: categoryId,
            AccountId: accountId,
            CreditCardId: creditCardId,
            Source: source,
            Notes: string.IsNullOrWhiteSpace(notes) ? null : notes.Trim()));
    }

    public TransactionRecord Update(long id, UpdateTransactionData patch, bool applyToFuture = true)
    {
        var existing = repo.FindById(id) ?? throw new NotFoundError("Lançamento não encontrado.");
        if (patch.Description is not null && string.IsNullOrWhiteSpace(patch.Description))
            throw new ValidationError("A descrição não pode ser vazia.");
        if (patch.AmountCents.HasValue) Money.AssertPositiveCents(patch.AmountCents.Value, "amountCents");
        if (patch.TransactionDate is not null) Dates.AssertDateKey(patch.TransactionDate, "transactionDate");
        if (patch.CompetenceMonth is not null) Dates.AssertMonthKey(patch.CompetenceMonth, "competenceMonth");

        if (patch.UpdateCategoryId) ReferenceValidator.EnsureCategoryExists(categoryReader, patch.CategoryId);
        if (patch.UpdateAccountId) ReferenceValidator.EnsureAccountExists(accountReader, patch.AccountId);
        if (patch.UpdateCreditCardId) ReferenceValidator.EnsureCreditCardExists(cardReader, patch.CreditCardId);

        var cleanPatch = patch with
        {
            Description = patch.Description?.Trim(),
            Notes = patch.UpdateNotes ? (string.IsNullOrWhiteSpace(patch.Notes) ? null : patch.Notes.Trim()) : null
        };

        var updated = repo.Update(id, cleanPatch) ?? throw new NotFoundError("Lançamento não encontrado.");

        if (existing.RecurringRuleId.HasValue && applyToFuture)
            PropagateToRecurringRule(existing.RecurringRuleId.Value, existing.CompetenceMonth, cleanPatch);

        return updated;
    }

    public TransactionRecord UpdateStatus(long id, string status) =>
        repo.UpdateStatus(id, status) ?? throw new NotFoundError("Lançamento não encontrado.");

    public void Delete(long id)
    {
        var existing = repo.FindById(id) ?? throw new NotFoundError("Lançamento não encontrado.");
        if (existing.RecurringRuleId.HasValue)
            skipRecorder?.MarkSkipped(existing.RecurringRuleId.Value, existing.CompetenceMonth);
        repo.Delete(id);
    }

    private void PropagateToRecurringRule(long ruleId, string fromMonth, UpdateTransactionData cleanPatch)
    {
        var rulePatch = new RecurringRulePatch(
            Description: cleanPatch.Description,
            Type: cleanPatch.Type,
            AmountCents: cleanPatch.AmountCents,
            DayOfMonth: cleanPatch.TransactionDate is not null ? int.Parse(cleanPatch.TransactionDate.Substring(8, 2)) : null,
            UpdateCategoryId: cleanPatch.UpdateCategoryId,
            CategoryId: cleanPatch.CategoryId,
            UpdateAccountId: cleanPatch.UpdateAccountId,
            AccountId: cleanPatch.AccountId,
            UpdateCreditCardId: cleanPatch.UpdateCreditCardId,
            CreditCardId: cleanPatch.CreditCardId);

        var hasChanges = rulePatch.Description is not null
            || rulePatch.Type is not null
            || rulePatch.AmountCents.HasValue
            || rulePatch.DayOfMonth.HasValue
            || rulePatch.UpdateCategoryId
            || rulePatch.UpdateAccountId
            || rulePatch.UpdateCreditCardId;

        if (!hasChanges) return;

        ruleUpdater?.Update(ruleId, rulePatch);
        repo.UpdatePendingByRecurringRule(ruleId, fromMonth, rulePatch);
    }
}
