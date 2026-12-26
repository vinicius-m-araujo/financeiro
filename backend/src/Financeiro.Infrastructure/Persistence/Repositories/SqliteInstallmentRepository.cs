using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteInstallmentRepository(FinanceiroDbContext db) : IInstallmentRepository
{
    private static InstallmentGroupRecord Map(InstallmentGroupEntity e) =>
        new(e.Id, e.Description, e.TotalAmountCents, e.InstallmentCount, e.CreditCardId, e.CategoryId, e.PurchaseDate, e.FirstCompetenceMonth, e.CreatedAt);

    public List<InstallmentGroupRecord> ListGroups() =>
        db.InstallmentGroups.AsNoTracking().OrderByDescending(g => g.Id).ToList().Select(Map).ToList();

    public (InstallmentGroupRecord Group, List<TransactionRecord> Transactions) CreateGroupWithTransactions(
        string description, long totalAmountCents, int installmentCount, long? creditCardId, long? categoryId,
        string purchaseDate, string firstCompetenceMonth, IReadOnlyList<CreateTransactionData> transactionDrafts)
    {
        using var tx = db.Database.BeginTransaction();
        var now = DateTimeOffset.UtcNow.ToString("O");
        var group = new InstallmentGroupEntity
        {
            Description = description,
            TotalAmountCents = totalAmountCents,
            InstallmentCount = installmentCount,
            CreditCardId = creditCardId,
            CategoryId = categoryId,
            PurchaseDate = purchaseDate,
            FirstCompetenceMonth = firstCompetenceMonth,
            CreatedAt = now
        };
        db.InstallmentGroups.Add(group);
        db.SaveChanges();

        var entities = transactionDrafts.Select(d => new TransactionEntity
        {
            Description = d.Description,
            Type = d.Type,
            AmountCents = d.AmountCents,
            TransactionDate = d.TransactionDate,
            CompetenceMonth = d.CompetenceMonth,
            Status = d.Status,
            CategoryId = d.CategoryId,
            AccountId = d.AccountId,
            CreditCardId = d.CreditCardId,
            InstallmentGroupId = group.Id,
            InstallmentNumber = d.InstallmentNumber,
            Source = d.Source,
            Notes = d.Notes,
            CreatedAt = now
        }).ToList();
        db.Transactions.AddRange(entities);
        db.SaveChanges();
        tx.Commit();

        var counts = new Dictionary<long, int> { [group.Id] = group.InstallmentCount };
        return (Map(group), entities.Select(e => SqliteTransactionRepository.Map(e, counts)).ToList());
    }

    public bool DeleteGroup(long id)
    {
        var e = db.InstallmentGroups.FirstOrDefault(g => g.Id == id);
        if (e is null) return false;
        db.InstallmentGroups.Remove(e);
        db.SaveChanges();
        return true;
    }
}
