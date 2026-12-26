using Financeiro.Domain;

namespace Financeiro.Application;

public sealed record CardInvoiceSummary(
    CreditCardRecord Card,
    string Month,
    long TotalCents,
    long PaidCents,
    long PendingCents,
    List<TransactionRecord> Items);

public sealed class CreditCardService(ICreditCardRepository creditCardRepository, ITransactionRepository transactionRepository)
{
    private static void AssertValidDay(int day, string fieldLabel)
    {
        if (day < 1 || day > 31) throw new ValidationError($"O campo \"{fieldLabel}\" deve estar entre 1 e 31.");
    }

    public List<CreditCardRecord> List(bool includeArchived = false) => creditCardRepository.List(includeArchived);

    public CreditCardRecord Create(string name, int closingDay, int dueDay, long? limitCents, string color)
    {
        var trimmedName = name.Trim();
        if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome do cartão é obrigatório.");
        AssertValidDay(closingDay, "dia de fechamento");
        AssertValidDay(dueDay, "dia de vencimento");
        if (limitCents.HasValue) Money.AssertPositiveCents(limitCents.Value, "limite");
        var resolvedColor = string.IsNullOrWhiteSpace(color) ? "#8b5cf6" : color.Trim();
        return creditCardRepository.Create(trimmedName, closingDay, dueDay, limitCents, resolvedColor);
    }

    public CreditCardRecord Update(
        long id,
        string? name,
        int? closingDay,
        int? dueDay,
        long? limitCents,
        bool updateLimit,
        string? color,
        bool? isArchived)
    {
        var existingCard = creditCardRepository.FindById(id) ?? throw new NotFoundError("Cartão não encontrado.");
        string? trimmedName = null;
        if (name is not null)
        {
            trimmedName = name.Trim();
            if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome do cartão não pode ser vazio.");
        }
        if (closingDay.HasValue) AssertValidDay(closingDay.Value, "dia de fechamento");
        if (dueDay.HasValue) AssertValidDay(dueDay.Value, "dia de vencimento");
        if (updateLimit && limitCents.HasValue) Money.AssertPositiveCents(limitCents.Value, "limite");

        var nextColor = color is not null ? (string.IsNullOrWhiteSpace(color) ? existingCard.Color : color.Trim()) : null;
        return creditCardRepository.Update(id, trimmedName, closingDay, dueDay, limitCents, updateLimit, nextColor, isArchived)
            ?? throw new NotFoundError("Cartão não encontrado.");
    }

    public void Delete(long id)
    {
        if (!creditCardRepository.Delete(id)) throw new NotFoundError("Cartão não encontrado.");
    }

    public CardInvoiceSummary GetInvoice(long cardId, string month)
    {
        Dates.AssertMonthKey(month, "month");
        var creditCard = creditCardRepository.FindById(cardId) ?? throw new NotFoundError("Cartão não encontrado.");
        var invoiceItems = transactionRepository.ListByFilter(new TransactionFilter(month, CreditCardId: cardId));
        long totalCents = 0, paidCents = 0, pendingCents = 0;
        foreach (var item in invoiceItems)
        {
            totalCents += item.AmountCents;
            if (item.Status == "paid") paidCents += item.AmountCents;
            else pendingCents += item.AmountCents;
        }
        return new CardInvoiceSummary(creditCard, month, totalCents, paidCents, pendingCents, invoiceItems);
    }

    public int PayInvoice(long cardId, string month)
    {
        Dates.AssertMonthKey(month, "month");
        if (creditCardRepository.FindById(cardId) is null) throw new NotFoundError("Cartão não encontrado.");
        return transactionRepository.MarkCardInvoicePaid(cardId, month);
    }
}
