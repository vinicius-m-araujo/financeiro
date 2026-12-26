using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteTransactionRepository(FinanceiroDbContext dbContext) : ITransactionRepository
{
    private Dictionary<long, int> LoadGroupCounts() =>
        dbContext.InstallmentGroups.AsNoTracking().ToDictionary(group => group.Id, group => group.InstallmentCount);

    internal static TransactionRecord MapToRecord(TransactionEntity entity, Dictionary<long, int> installmentCountsByGroupId) =>
        new(
            entity.Id,
            entity.Description,
            entity.Type,
            entity.AmountCents,
            entity.TransactionDate,
            entity.CompetenceMonth,
            entity.Status,
            entity.CategoryId,
            entity.AccountId,
            entity.CreditCardId,
            entity.InstallmentGroupId,
            entity.InstallmentNumber,
            entity.InstallmentGroupId.HasValue && installmentCountsByGroupId.TryGetValue(entity.InstallmentGroupId.Value, out var installmentCount)
                ? installmentCount
                : null,
            entity.RecurringRuleId,
            entity.Source,
            entity.Notes,
            entity.CreatedAt);

    public List<TransactionRecord> ListByFilter(TransactionFilter filter)
    {
        var query = dbContext.Transactions.AsNoTracking().Where(transaction => transaction.CompetenceMonth == filter.Month);
        if (!string.IsNullOrEmpty(filter.Type)) query = query.Where(transaction => transaction.Type == filter.Type);
        if (!string.IsNullOrEmpty(filter.Status)) query = query.Where(transaction => transaction.Status == filter.Status);
        if (filter.CategoryId.HasValue) query = query.Where(transaction => transaction.CategoryId == filter.CategoryId.Value);
        if (filter.AccountId.HasValue) query = query.Where(transaction => transaction.AccountId == filter.AccountId.Value);
        if (filter.CreditCardId.HasValue) query = query.Where(transaction => transaction.CreditCardId == filter.CreditCardId.Value);

        var rows = query
            .OrderByDescending(transaction => transaction.TransactionDate)
            .ThenByDescending(transaction => transaction.Id)
            .ToList();
        var installmentCountsByGroupId = LoadGroupCounts();
        return rows.Select(row => MapToRecord(row, installmentCountsByGroupId)).ToList();
    }

    public List<TransactionRecord> ListByMonthRange(string startMonth, string endMonth)
    {
        var rows = dbContext.Transactions.AsNoTracking()
            .Where(transaction => string.Compare(transaction.CompetenceMonth, startMonth) >= 0 && string.Compare(transaction.CompetenceMonth, endMonth) <= 0)
            .OrderBy(transaction => transaction.CompetenceMonth)
            .ToList();
        var installmentCountsByGroupId = LoadGroupCounts();
        return rows.Select(row => MapToRecord(row, installmentCountsByGroupId)).ToList();
    }

    public TransactionRecord? FindById(long id)
    {
        var entity = dbContext.Transactions.AsNoTracking().FirstOrDefault(transaction => transaction.Id == id);
        return entity is null ? null : MapToRecord(entity, LoadGroupCounts());
    }

    public TransactionRecord? FindByRecurringRuleAndMonth(long ruleId, string month)
    {
        var entity = dbContext.Transactions.AsNoTracking()
            .FirstOrDefault(transaction => transaction.RecurringRuleId == ruleId && transaction.CompetenceMonth == month);
        return entity is null ? null : MapToRecord(entity, LoadGroupCounts());
    }

    public TransactionRecord Create(CreateTransactionData data)
    {
        var entity = BuildEntity(data, DateTimeOffset.UtcNow.ToString("O"));
        dbContext.Transactions.Add(entity);
        dbContext.SaveChanges();
        return MapToRecord(entity, LoadGroupCounts());
    }

    public List<TransactionRecord> CreateMany(IReadOnlyList<CreateTransactionData> dataList)
    {
        var createdAt = DateTimeOffset.UtcNow.ToString("O");
        var entities = dataList.Select(data => BuildEntity(data, createdAt)).ToList();
        dbContext.Transactions.AddRange(entities);
        dbContext.SaveChanges();
        var installmentCountsByGroupId = LoadGroupCounts();
        return entities.Select(entity => MapToRecord(entity, installmentCountsByGroupId)).ToList();
    }

    public TransactionRecord? Update(long id, UpdateTransactionData patch)
    {
        var entity = dbContext.Transactions.FirstOrDefault(transaction => transaction.Id == id);
        if (entity is null) return null;
        if (patch.Description is not null) entity.Description = patch.Description;
        if (patch.Type is not null) entity.Type = patch.Type;
        if (patch.AmountCents.HasValue) entity.AmountCents = patch.AmountCents.Value;
        if (patch.TransactionDate is not null) entity.TransactionDate = patch.TransactionDate;
        if (patch.CompetenceMonth is not null) entity.CompetenceMonth = patch.CompetenceMonth;
        if (patch.Status is not null) entity.Status = patch.Status;
        if (patch.UpdateCategoryId) entity.CategoryId = patch.CategoryId;
        if (patch.UpdateAccountId) entity.AccountId = patch.AccountId;
        if (patch.UpdateCreditCardId) entity.CreditCardId = patch.CreditCardId;
        if (patch.UpdateNotes) entity.Notes = patch.Notes;
        dbContext.SaveChanges();
        return MapToRecord(entity, LoadGroupCounts());
    }

    public TransactionRecord? UpdateStatus(long id, string status)
    {
        var entity = dbContext.Transactions.FirstOrDefault(transaction => transaction.Id == id);
        if (entity is null) return null;
        entity.Status = status;
        dbContext.SaveChanges();
        return MapToRecord(entity, LoadGroupCounts());
    }

    public int UpdatePendingByRecurringRule(long ruleId, string fromMonth, RecurringRulePatch patch)
    {
        var pendingTransactions = dbContext.Transactions
            .Where(transaction => transaction.RecurringRuleId == ruleId && transaction.Status == "pending" && string.Compare(transaction.CompetenceMonth, fromMonth) >= 0)
            .ToList();

        foreach (var transaction in pendingTransactions)
        {
            if (patch.Description is not null) transaction.Description = patch.Description;
            if (patch.Type is not null) transaction.Type = patch.Type;
            if (patch.AmountCents.HasValue) transaction.AmountCents = patch.AmountCents.Value;
            if (patch.UpdateCategoryId) transaction.CategoryId = patch.CategoryId;
            if (patch.UpdateAccountId) transaction.AccountId = patch.AccountId;
            if (patch.UpdateCreditCardId) transaction.CreditCardId = patch.CreditCardId;
            if (patch.DayOfMonth.HasValue) transaction.TransactionDate = Dates.BuildDateInMonth(transaction.CompetenceMonth, patch.DayOfMonth.Value);
        }

        if (pendingTransactions.Count > 0) dbContext.SaveChanges();
        return pendingTransactions.Count;
    }

    public bool Delete(long id)
    {
        var entity = dbContext.Transactions.FirstOrDefault(transaction => transaction.Id == id);
        if (entity is null) return false;
        dbContext.Transactions.Remove(entity);
        dbContext.SaveChanges();
        return true;
    }

    public int MarkCardInvoicePaid(long creditCardId, string month)
    {
        var pendingTransactions = dbContext.Transactions
            .Where(transaction => transaction.CreditCardId == creditCardId && transaction.CompetenceMonth == month && transaction.Status == "pending")
            .ToList();
        foreach (var transaction in pendingTransactions) transaction.Status = "paid";
        if (pendingTransactions.Count > 0) dbContext.SaveChanges();
        return pendingTransactions.Count;
    }

    private static TransactionEntity BuildEntity(CreateTransactionData data, string createdAt) => new()
    {
        Description = data.Description,
        Type = data.Type,
        AmountCents = data.AmountCents,
        TransactionDate = data.TransactionDate,
        CompetenceMonth = data.CompetenceMonth,
        Status = data.Status,
        CategoryId = data.CategoryId,
        AccountId = data.AccountId,
        CreditCardId = data.CreditCardId,
        InstallmentGroupId = data.InstallmentGroupId,
        InstallmentNumber = data.InstallmentNumber,
        RecurringRuleId = data.RecurringRuleId,
        Source = data.Source,
        Notes = data.Notes,
        CreatedAt = createdAt
    };
}
