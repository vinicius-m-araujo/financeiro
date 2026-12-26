using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class InstallmentService(
    IInstallmentRepository repo,
    ICreditCardReader cardReader,
    ICategoryReader categoryReader,
    IAccountReader? accountReader = null)
{
    public List<InstallmentGroupRecord> ListGroups() => repo.ListGroups();

    public (InstallmentGroupRecord Group, List<TransactionRecord> Transactions) CreatePurchase(
        string description,
        long totalAmountCents,
        int installmentCount,
        string purchaseDate,
        int paidInstallmentsCount = 0,
        long? creditCardId = null,
        long? accountId = null,
        long? categoryId = null,
        string? firstCompetenceMonth = null,
        string source = "manual",
        string? notes = null)
    {
        var trimmed = description.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("A descrição da compra parcelada é obrigatória.");

        var card = ReferenceValidator.EnsureCreditCardExists(cardReader, creditCardId);
        ReferenceValidator.EnsureCategoryExists(categoryReader, categoryId);
        ReferenceValidator.EnsureAccountExists(accountReader, accountId);

        var schedule = CreditCardLogic.BuildInstallmentSchedule(
            totalAmountCents,
            installmentCount,
            purchaseDate,
            paidInstallmentsCount,
            card?.ClosingDay,
            firstCompetenceMonth);

        var cleanNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        var drafts = schedule.Installments.Select(item => new CreateTransactionData(
            Description: trimmed,
            Type: "expense",
            AmountCents: item.AmountCents,
            TransactionDate: purchaseDate,
            CompetenceMonth: item.CompetenceMonth,
            Status: item.Status,
            CategoryId: categoryId,
            AccountId: accountId,
            CreditCardId: creditCardId,
            InstallmentNumber: item.InstallmentNumber,
            Source: source,
            Notes: cleanNotes)).ToList();

        return repo.CreateGroupWithTransactions(
            trimmed, totalAmountCents, installmentCount, creditCardId, categoryId, purchaseDate, schedule.FirstCompetenceMonth, drafts);
    }

    public void DeleteGroup(long id)
    {
        if (!repo.DeleteGroup(id)) throw new NotFoundError("Parcelamento não encontrado.");
    }
}
