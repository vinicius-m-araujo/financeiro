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

    public InstallmentGroupRecord? FindGroupById(long id)
    {
        var entity = dbContext.InstallmentGroups.AsNoTracking().FirstOrDefault(group => group.Id == id);
        return entity is null ? null : MapToRecord(entity);
    }

    public List<TransactionRecord> ListTransactionsByGroup(long groupId)
    {
        var counts = dbContext.InstallmentGroups.AsNoTracking()
            .Where(group => group.Id == groupId)
            .ToDictionary(group => group.Id, group => group.InstallmentCount);

        return dbContext.Transactions.AsNoTracking()
            .Where(transaction => transaction.InstallmentGroupId == groupId)
            .OrderBy(transaction => transaction.InstallmentNumber)
            .ThenBy(transaction => transaction.CompetenceMonth)
            .ToList()
            .Select(entity => SqliteTransactionRepository.MapToRecord(entity, counts))
            .ToList();
    }

    public List<TransactionRecord> ListAllInstallmentTransactions()
    {
        var counts = dbContext.InstallmentGroups.AsNoTracking()
            .ToDictionary(group => group.Id, group => group.InstallmentCount);

        return dbContext.Transactions.AsNoTracking()
            .Where(transaction => transaction.InstallmentGroupId != null)
            .OrderBy(transaction => transaction.InstallmentGroupId)
            .ThenBy(transaction => transaction.InstallmentNumber)
            .ToList()
            .Select(entity => SqliteTransactionRepository.MapToRecord(entity, counts))
            .ToList();
    }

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

    public List<TransactionRecord> ApplyAdvancePlan(IReadOnlyList<InstallmentAdvanceUpdate> updates)
    {
        if (updates.Count == 0) return [];

        using var dbTransaction = dbContext.Database.BeginTransaction();
        var ids = updates.Select(u => u.TransactionId).ToList();
        var entitiesById = dbContext.Transactions
            .Where(transaction => ids.Contains(transaction.Id))
            .ToDictionary(transaction => transaction.Id);

        var updatedEntities = new List<TransactionEntity>(updates.Count);
        foreach (var update in updates)
        {
            if (!entitiesById.TryGetValue(update.TransactionId, out var entity))
                continue;

            entity.CompetenceMonth = update.CompetenceMonth;
            entity.Status = update.Status;
            entity.AmountCents = update.AmountCents;
            entity.Notes = update.Notes;
            updatedEntities.Add(entity);
        }

        dbContext.SaveChanges();
        dbTransaction.Commit();

        var counts = dbContext.InstallmentGroups.AsNoTracking()
            .ToDictionary(group => group.Id, group => group.InstallmentCount);

        return updatedEntities
            .Select(entity => SqliteTransactionRepository.MapToRecord(entity, counts))
            .ToList();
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
