using Financeiro.Domain;

namespace Financeiro.Application;

public interface IInstallmentRepository
{
    List<InstallmentGroupRecord> ListGroups();
    (InstallmentGroupRecord Group, List<TransactionRecord> Transactions) CreateGroupWithTransactions(
        string description,
        long totalAmountCents,
        int installmentCount,
        long? creditCardId,
        long? categoryId,
        string purchaseDate,
        string firstCompetenceMonth,
        IReadOnlyList<CreateTransactionData> transactionDrafts);
    bool DeleteGroup(long id);
}
