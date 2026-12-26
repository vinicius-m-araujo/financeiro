using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteTransactionRepository(FinanceiroDbContext db) : ITransactionRepository
{
    private Dictionary<long, int> LoadGroupCounts() =>
        db.InstallmentGroups.AsNoTracking().ToDictionary(g => g.Id, g => g.InstallmentCount);

    internal static TransactionRecord Map(TransactionEntity e, Dictionary<long, int> groupCounts) =>
        new(
            e.Id, e.Description, e.Type, e.AmountCents, e.TransactionDate, e.CompetenceMonth,
            e.Status, e.CategoryId, e.AccountId, e.CreditCardId, e.InstallmentGroupId,
            e.InstallmentNumber,
            e.InstallmentGroupId.HasValue && groupCounts.TryGetValue(e.InstallmentGroupId.Value, out var cnt) ? cnt : null,
            e.RecurringRuleId, e.Source, e.Notes, e.CreatedAt);

    public List<TransactionRecord> ListByFilter(TransactionFilter filter)
    {
        var q = db.Transactions.AsNoTracking().Where(t => t.CompetenceMonth == filter.Month);
        if (!string.IsNullOrEmpty(filter.Type)) q = q.Where(t => t.Type == filter.Type);
        if (!string.IsNullOrEmpty(filter.Status)) q = q.Where(t => t.Status == filter.Status);
        if (filter.CategoryId.HasValue) q = q.Where(t => t.CategoryId == filter.CategoryId.Value);
        if (filter.AccountId.HasValue) q = q.Where(t => t.AccountId == filter.AccountId.Value);
        if (filter.CreditCardId.HasValue) q = q.Where(t => t.CreditCardId == filter.CreditCardId.Value);

        var rows = q.OrderByDescending(t => t.TransactionDate).ThenByDescending(t => t.Id).ToList();
        var counts = LoadGroupCounts();
        return rows.Select(r => Map(r, counts)).ToList();
    }

    public List<TransactionRecord> ListByMonthRange(string startMonth, string endMonth)
    {
        var rows = db.Transactions.AsNoTracking()
            .Where(t => string.Compare(t.CompetenceMonth, startMonth) >= 0 && string.Compare(t.CompetenceMonth, endMonth) <= 0)
            .OrderBy(t => t.CompetenceMonth)
            .ToList();
        var counts = LoadGroupCounts();
        return rows.Select(r => Map(r, counts)).ToList();
    }

    public TransactionRecord? FindById(long id)
    {
        var e = db.Transactions.AsNoTracking().FirstOrDefault(t => t.Id == id);
        if (e is null) return null;
        return Map(e, LoadGroupCounts());
    }

    public TransactionRecord? FindByRecurringRuleAndMonth(long ruleId, string month)
    {
        var e = db.Transactions.AsNoTracking().FirstOrDefault(t => t.RecurringRuleId == ruleId && t.CompetenceMonth == month);
        if (e is null) return null;
        return Map(e, LoadGroupCounts());
    }

    public TransactionRecord Create(CreateTransactionData data)
    {
        var e = new TransactionEntity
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
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        db.Transactions.Add(e);
        db.SaveChanges();
        return Map(e, LoadGroupCounts());
    }

    public List<TransactionRecord> CreateMany(IReadOnlyList<CreateTransactionData> data)
    {
        var now = DateTimeOffset.UtcNow.ToString("O");
        var entities = data.Select(d => new TransactionEntity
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
            InstallmentGroupId = d.InstallmentGroupId,
            InstallmentNumber = d.InstallmentNumber,
            RecurringRuleId = d.RecurringRuleId,
            Source = d.Source,
            Notes = d.Notes,
            CreatedAt = now
        }).ToList();
        db.Transactions.AddRange(entities);
        db.SaveChanges();
        var counts = LoadGroupCounts();
        return entities.Select(e => Map(e, counts)).ToList();
    }

    public TransactionRecord? Update(long id, UpdateTransactionData patch)
    {
        var e = db.Transactions.FirstOrDefault(t => t.Id == id);
        if (e is null) return null;
        if (patch.Description is not null) e.Description = patch.Description;
        if (patch.Type is not null) e.Type = patch.Type;
        if (patch.AmountCents.HasValue) e.AmountCents = patch.AmountCents.Value;
        if (patch.TransactionDate is not null) e.TransactionDate = patch.TransactionDate;
        if (patch.CompetenceMonth is not null) e.CompetenceMonth = patch.CompetenceMonth;
        if (patch.Status is not null) e.Status = patch.Status;
        if (patch.UpdateCategoryId) e.CategoryId = patch.CategoryId;
        if (patch.UpdateAccountId) e.AccountId = patch.AccountId;
        if (patch.UpdateCreditCardId) e.CreditCardId = patch.CreditCardId;
        if (patch.UpdateNotes) e.Notes = patch.Notes;
        db.SaveChanges();
        return Map(e, LoadGroupCounts());
    }

    public TransactionRecord? UpdateStatus(long id, string status)
    {
        var e = db.Transactions.FirstOrDefault(t => t.Id == id);
        if (e is null) return null;
        e.Status = status;
        db.SaveChanges();
        return Map(e, LoadGroupCounts());
    }

    public int UpdatePendingByRecurringRule(long ruleId, string fromMonth, RecurringRulePatch patch)
    {
        var rows = db.Transactions
            .Where(t => t.RecurringRuleId == ruleId && t.Status == "pending" && string.Compare(t.CompetenceMonth, fromMonth) >= 0)
            .ToList();

        foreach (var e in rows)
        {
            if (patch.Description is not null) e.Description = patch.Description;
            if (patch.Type is not null) e.Type = patch.Type;
            if (patch.AmountCents.HasValue) e.AmountCents = patch.AmountCents.Value;
            if (patch.UpdateCategoryId) e.CategoryId = patch.CategoryId;
            if (patch.UpdateAccountId) e.AccountId = patch.AccountId;
            if (patch.UpdateCreditCardId) e.CreditCardId = patch.CreditCardId;
            if (patch.DayOfMonth.HasValue) e.TransactionDate = Dates.BuildDateInMonth(e.CompetenceMonth, patch.DayOfMonth.Value);
        }

        if (rows.Count > 0) db.SaveChanges();
        return rows.Count;
    }

    public bool Delete(long id)
    {
        var e = db.Transactions.FirstOrDefault(t => t.Id == id);
        if (e is null) return false;
        db.Transactions.Remove(e);
        db.SaveChanges();
        return true;
    }

    public int MarkCardInvoicePaid(long creditCardId, string month)
    {
        var rows = db.Transactions
            .Where(t => t.CreditCardId == creditCardId && t.CompetenceMonth == month && t.Status == "pending")
            .ToList();
        foreach (var r in rows) r.Status = "paid";
        if (rows.Count > 0) db.SaveChanges();
        return rows.Count;
    }
}
