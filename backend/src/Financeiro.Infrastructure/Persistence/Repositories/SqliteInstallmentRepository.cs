using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteInstallmentRepository(FinanceiroDbContext dbContext) : IInstallmentRepository
{
    private static InstallmentGroupRecord MapToRecord(InstallmentGroupEntity entity) =>
        new(entity.Id, entity.Description, entity.TotalAmountCents, entity.InstallmentCount, entity.CreditCardId, entity.CategoryId, entity.PurchaseDate, entity.FirstCompetenceMonth, entity.CreatedAt);

    public List<InstallmentGroupRecord> ListGroups() =>
        dbContext.InstallmentGroups.AsNoTracking()
            .OrderByDescending(group => group.Id)
            .ToList()
            .Select(MapToRecord)
            .ToList();

    public (InstallmentGroupRecord Group, List<TransactionRecord> Transactions) CreateGroupWithTransactions(
        string description,
        long totalAmountCents,
        int installmentCount,
        long? creditCardId,
        long? categoryId,
        string purchaseDate,
        string firstCompetenceMonth,
        IReadOnlyList<CreateTransactionData> transactionDrafts)
    {
        using var dbTransaction = dbContext.Database.BeginTransaction();
        var createdAt = DateTimeOffset.UtcNow.ToString("O");
        var groupEntity = new InstallmentGroupEntity
        {
            Description = description,
            TotalAmountCents = totalAmountCents,
            InstallmentCount = installmentCount,
            CreditCardId = creditCardId,
            CategoryId = categoryId,
            PurchaseDate = purchaseDate,
            FirstCompetenceMonth = firstCompetenceMonth,
            CreatedAt = createdAt
        };
        dbContext.InstallmentGroups.Add(groupEntity);
        dbContext.SaveChanges();

        var transactionEntities = transactionDrafts.Select(draft => new TransactionEntity
        {
            Description = draft.Description,
            Type = draft.Type,
            AmountCents = draft.AmountCents,
            TransactionDate = draft.TransactionDate,
            CompetenceMonth = draft.CompetenceMonth,
            Status = draft.Status,
            CategoryId = draft.CategoryId,
            AccountId = draft.AccountId,
            CreditCardId = draft.CreditCardId,
            InstallmentGroupId = groupEntity.Id,
            InstallmentNumber = draft.InstallmentNumber,
            Source = draft.Source,
            Notes = draft.Notes,
            CreatedAt = createdAt
        }).ToList();

        dbContext.Transactions.AddRange(transactionEntities);
        dbContext.SaveChanges();
        dbTransaction.Commit();

        var installmentCountsByGroupId = new Dictionary<long, int> { [groupEntity.Id] = groupEntity.InstallmentCount };
        var mappedTransactions = transactionEntities
            .Select(entity => SqliteTransactionRepository.MapToRecord(entity, installmentCountsByGroupId))
            .ToList();
        return (MapToRecord(groupEntity), mappedTransactions);
    }

    public bool DeleteGroup(long id)
    {
        var groupEntity = dbContext.InstallmentGroups.FirstOrDefault(group => group.Id == id);
        if (groupEntity is null) return false;
        dbContext.InstallmentGroups.Remove(groupEntity);
        dbContext.SaveChanges();
        return true;
    }
}
