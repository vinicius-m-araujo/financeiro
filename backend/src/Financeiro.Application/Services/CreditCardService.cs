using Financeiro.Domain;

namespace Financeiro.Application;

public sealed record CardInvoiceSummary(
    CreditCardRecord Card,
    string Month,
    long TotalCents,
    long PaidCents,
    long PendingCents,
    List<TransactionRecord> Items);

public sealed class CreditCardService(ICreditCardRepository cardRepo, ITransactionRepository txRepo)
{
    private static void AssertDay(int day, string label)
    {
        if (day < 1 || day > 31) throw new ValidationError($"O campo \"{label}\" deve estar entre 1 e 31.");
    }

    public List<CreditCardRecord> List(bool includeArchived = false) => cardRepo.List(includeArchived);

    public CreditCardRecord Create(string name, int closingDay, int dueDay, long? limitCents, string color)
    {
        var trimmed = name.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("O nome do cartão é obrigatório.");
        AssertDay(closingDay, "dia de fechamento");
        AssertDay(dueDay, "dia de vencimento");
        if (limitCents.HasValue) Money.AssertPositiveCents(limitCents.Value, "limite");
        return cardRepo.Create(trimmed, closingDay, dueDay, limitCents, string.IsNullOrWhiteSpace(color) ? "#8b5cf6" : color.Trim());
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
        var existing = cardRepo.FindById(id) ?? throw new NotFoundError("Cartão não encontrado.");
        string? trimmedName = null;
        if (name is not null)
        {
            trimmedName = name.Trim();
            if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome do cartão não pode ser vazio.");
        }
        if (closingDay.HasValue) AssertDay(closingDay.Value, "dia de fechamento");
        if (dueDay.HasValue) AssertDay(dueDay.Value, "dia de vencimento");
        if (updateLimit && limitCents.HasValue) Money.AssertPositiveCents(limitCents.Value, "limite");

        var nextColor = color is not null ? (string.IsNullOrWhiteSpace(color) ? existing.Color : color.Trim()) : null;
        return cardRepo.Update(id, trimmedName, closingDay, dueDay, limitCents, updateLimit, nextColor, isArchived)
            ?? throw new NotFoundError("Cartão não encontrado.");
    }

    public void Delete(long id)
    {
        if (!cardRepo.Delete(id)) throw new NotFoundError("Cartão não encontrado.");
    }

    public CardInvoiceSummary GetInvoice(long cardId, string month)
    {
        Dates.AssertMonthKey(month, "month");
        var card = cardRepo.FindById(cardId) ?? throw new NotFoundError("Cartão não encontrado.");
        var items = txRepo.ListByFilter(new TransactionFilter(month, CreditCardId: cardId));
        long total = 0, paid = 0, pending = 0;
        foreach (var item in items)
        {
            total += item.AmountCents;
            if (item.Status == "paid") paid += item.AmountCents;
            else pending += item.AmountCents;
        }
        return new CardInvoiceSummary(card, month, total, paid, pending, items);
    }

    public int PayInvoice(long cardId, string month)
    {
        Dates.AssertMonthKey(month, "month");
        if (cardRepo.FindById(cardId) is null) throw new NotFoundError("Cartão não encontrado.");
        return txRepo.MarkCardInvoicePaid(cardId, month);
    }
}
