using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class InstallmentService(
    IInstallmentRepository installmentRepository,
    ICreditCardReader creditCardReader,
    ICategoryReader categoryReader,
    IAccountReader? accountReader = null)
{
    public List<InstallmentGroupRecord> ListGroups() => installmentRepository.ListGroups();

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
        var trimmedDescription = description.Trim();
        if (string.IsNullOrEmpty(trimmedDescription)) throw new ValidationError("A descrição da compra parcelada é obrigatória.");

        var creditCard = ReferenceValidator.EnsureCreditCardExists(creditCardReader, creditCardId);
        ReferenceValidator.EnsureCategoryExists(categoryReader, categoryId);
        ReferenceValidator.EnsureAccountExists(accountReader, accountId);

        var schedule = CreditCardLogic.BuildInstallmentSchedule(
            totalAmountCents,
            installmentCount,
            purchaseDate,
            paidInstallmentsCount,
            creditCard?.ClosingDay,
            firstCompetenceMonth);

        var sanitizedNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        var transactionDrafts = schedule.Installments.Select(installment => new CreateTransactionData(
            Description: trimmedDescription,
            Type: "expense",
            AmountCents: installment.AmountCents,
            TransactionDate: purchaseDate,
            CompetenceMonth: installment.CompetenceMonth,
            Status: installment.Status,
            CategoryId: categoryId,
            AccountId: accountId,
            CreditCardId: creditCardId,
            InstallmentNumber: installment.InstallmentNumber,
            Source: source,
            Notes: sanitizedNotes)).ToList();

        return installmentRepository.CreateGroupWithTransactions(
            trimmedDescription,
            totalAmountCents,
            installmentCount,
            creditCardId,
            categoryId,
            purchaseDate,
            schedule.FirstCompetenceMonth,
            transactionDrafts);
    }

    public void DeleteGroup(long id)
    {
        if (!installmentRepository.DeleteGroup(id)) throw new NotFoundError("Parcelamento não encontrado.");
    }
}
