using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class TransactionService(
    ITransactionRepository transactionRepository,
    ICategoryReader categoryReader,
    IAccountReader accountReader,
    ICreditCardReader? creditCardReader = null,
    IRecurrenceMaterializer? recurrenceMaterializer = null,
    IRecurrenceSkipRecorder? recurrenceSkipRecorder = null,
    IRecurrenceRuleUpdater? recurrenceRuleUpdater = null)
{
    public List<TransactionRecord> List(TransactionFilter filter)
    {
        Dates.AssertMonthKey(filter.Month, "month");
        recurrenceMaterializer?.EnsureMonthMaterialized(filter.Month);
        return transactionRepository.ListByFilter(filter);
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
        var trimmedDescription = description.Trim();
        if (string.IsNullOrEmpty(trimmedDescription)) throw new ValidationError("A descrição do lançamento é obrigatória.");
        Money.AssertPositiveCents(amountCents, "amountCents");
        Dates.AssertDateKey(transactionDate, "transactionDate");

        ReferenceValidator.EnsureCategoryExists(categoryReader, categoryId);
        ReferenceValidator.EnsureAccountExists(accountReader, accountId);
        var creditCard = ReferenceValidator.EnsureCreditCardExists(creditCardReader, creditCardId);

        var resolvedCompetenceMonth = !string.IsNullOrWhiteSpace(competenceMonth)
            ? Dates.AssertMonthKey(competenceMonth, "competenceMonth")
            : creditCard is not null
                ? CreditCardLogic.CalculateInvoiceMonth(transactionDate, creditCard.ClosingDay)
                : Dates.MonthKeyFromDate(transactionDate);

        return transactionRepository.Create(new CreateTransactionData(
            Description: trimmedDescription,
            Type: type,
            AmountCents: amountCents,
            TransactionDate: transactionDate,
            CompetenceMonth: resolvedCompetenceMonth,
            Status: status,
            CategoryId: categoryId,
            AccountId: accountId,
            CreditCardId: creditCardId,
            Source: source,
            Notes: string.IsNullOrWhiteSpace(notes) ? null : notes.Trim()));
    }

    public TransactionRecord Update(long id, UpdateTransactionData patch, bool applyToFuture = true)
    {
        var existingTransaction = transactionRepository.FindById(id) ?? throw new NotFoundError("Lançamento não encontrado.");
        if (patch.Description is not null && string.IsNullOrWhiteSpace(patch.Description))
            throw new ValidationError("A descrição não pode ser vazia.");
        if (patch.AmountCents.HasValue) Money.AssertPositiveCents(patch.AmountCents.Value, "amountCents");
        if (patch.TransactionDate is not null) Dates.AssertDateKey(patch.TransactionDate, "transactionDate");
        if (patch.CompetenceMonth is not null) Dates.AssertMonthKey(patch.CompetenceMonth, "competenceMonth");

        if (patch.UpdateCategoryId) ReferenceValidator.EnsureCategoryExists(categoryReader, patch.CategoryId);
        if (patch.UpdateAccountId) ReferenceValidator.EnsureAccountExists(accountReader, patch.AccountId);
        if (patch.UpdateCreditCardId) ReferenceValidator.EnsureCreditCardExists(creditCardReader, patch.CreditCardId);

        var sanitizedPatch = patch with
        {
            Description = patch.Description?.Trim(),
            Notes = patch.UpdateNotes ? (string.IsNullOrWhiteSpace(patch.Notes) ? null : patch.Notes.Trim()) : null
        };

        var updatedTransaction = transactionRepository.Update(id, sanitizedPatch) ?? throw new NotFoundError("Lançamento não encontrado.");

        if (existingTransaction.RecurringRuleId.HasValue && applyToFuture)
            PropagateToRecurringRule(existingTransaction.RecurringRuleId.Value, existingTransaction.CompetenceMonth, sanitizedPatch);

        return updatedTransaction;
    }

    public TransactionRecord UpdateStatus(long id, string status) =>
        transactionRepository.UpdateStatus(id, status) ?? throw new NotFoundError("Lançamento não encontrado.");

    public void Delete(long id)
    {
        var existingTransaction = transactionRepository.FindById(id) ?? throw new NotFoundError("Lançamento não encontrado.");
        if (existingTransaction.RecurringRuleId.HasValue)
            recurrenceSkipRecorder?.MarkSkipped(existingTransaction.RecurringRuleId.Value, existingTransaction.CompetenceMonth);
        transactionRepository.Delete(id);
    }

    private void PropagateToRecurringRule(long ruleId, string fromMonth, UpdateTransactionData sanitizedPatch)
    {
        var rulePatch = new RecurringRulePatch(
            Description: sanitizedPatch.Description,
            Type: sanitizedPatch.Type,
            AmountCents: sanitizedPatch.AmountCents,
            DayOfMonth: sanitizedPatch.TransactionDate is not null ? int.Parse(sanitizedPatch.TransactionDate.Substring(8, 2)) : null,
            UpdateCategoryId: sanitizedPatch.UpdateCategoryId,
            CategoryId: sanitizedPatch.CategoryId,
            UpdateAccountId: sanitizedPatch.UpdateAccountId,
            AccountId: sanitizedPatch.AccountId,
            UpdateCreditCardId: sanitizedPatch.UpdateCreditCardId,
            CreditCardId: sanitizedPatch.CreditCardId);

        var hasChanges = rulePatch.Description is not null
            || rulePatch.Type is not null
            || rulePatch.AmountCents.HasValue
            || rulePatch.DayOfMonth.HasValue
            || rulePatch.UpdateCategoryId
            || rulePatch.UpdateAccountId
            || rulePatch.UpdateCreditCardId;

        if (!hasChanges) return;

        recurrenceRuleUpdater?.Update(ruleId, rulePatch);
        transactionRepository.UpdatePendingByRecurringRule(ruleId, fromMonth, rulePatch);
    }
}
