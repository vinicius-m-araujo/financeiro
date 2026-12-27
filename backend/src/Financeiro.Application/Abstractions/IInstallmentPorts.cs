using Financeiro.Domain;

namespace Financeiro.Application;

public sealed record InstallmentAdvanceUpdate(
    long TransactionId,
    string CompetenceMonth,
    string Status,
    long AmountCents,
    string? Notes);

public interface IInstallmentRepository
{
    List<InstallmentGroupRecord> ListGroups();
    InstallmentGroupRecord? FindGroupById(long id);
    List<TransactionRecord> ListTransactionsByGroup(long groupId);
    List<TransactionRecord> ListAllInstallmentTransactions();
    (InstallmentGroupRecord Group, List<TransactionRecord> Transactions) CreateGroupWithTransactions(
        string description,
        long totalAmountCents,
        int installmentCount,
        long? creditCardId,
        long? categoryId,
        string purchaseDate,
        string firstCompetenceMonth,
        IReadOnlyList<CreateTransactionData> transactionDrafts);
    List<TransactionRecord> ApplyAdvancePlan(IReadOnlyList<InstallmentAdvanceUpdate> updates);
    bool DeleteGroup(long id);
}
