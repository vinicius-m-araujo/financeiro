using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteCategoryRepository(FinanceiroDbContext db) : ICategoryRepository
{
    private static CategoryRecord Map(CategoryEntity e) =>
        new(e.Id, e.Name, e.Type, e.Color, e.IsDefault != 0, e.CreatedAt);

    public List<CategoryRecord> List() =>
        db.Categories.AsNoTracking().OrderBy(c => c.Name).ToList().Select(Map).ToList();

    public CategoryRecord? FindById(long id)
    {
        var e = db.Categories.AsNoTracking().FirstOrDefault(c => c.Id == id);
        return e is null ? null : Map(e);
    }

    public int Count() => db.Categories.Count();

    public CategoryRecord Create(string name, string type, string color, bool isDefault = false)
    {
        var e = new CategoryEntity { Name = name, Type = type, Color = color, IsDefault = isDefault ? 1 : 0, CreatedAt = DateTimeOffset.UtcNow.ToString("O") };
        db.Categories.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public CategoryRecord? Update(long id, string? name, string? type, string? color)
    {
        var e = db.Categories.FirstOrDefault(c => c.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (type is not null) e.Type = type;
        if (color is not null) e.Color = color;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.Categories.FirstOrDefault(c => c.Id == id);
        if (e is null) return false;
        db.Categories.Remove(e);
        db.SaveChanges();
        return true;
    }
}

public sealed class SqliteAccountRepository(FinanceiroDbContext db) : IAccountRepository
{
    private static AccountRecord Map(AccountEntity e) =>
        new(e.Id, e.Name, e.Type, e.Color, e.IsArchived != 0, e.CreatedAt);

    public List<AccountRecord> List(bool includeArchived = false)
    {
        var q = db.Accounts.AsNoTracking();
        if (!includeArchived) q = q.Where(a => a.IsArchived == 0);
        return q.OrderBy(a => a.Name).ToList().Select(Map).ToList();
    }

    public AccountRecord? FindById(long id)
    {
        var e = db.Accounts.AsNoTracking().FirstOrDefault(a => a.Id == id);
        return e is null ? null : Map(e);
    }

    public AccountRecord Create(string name, string type, string color)
    {
        var e = new AccountEntity { Name = name, Type = type, Color = color, CreatedAt = DateTimeOffset.UtcNow.ToString("O") };
        db.Accounts.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public AccountRecord? Update(long id, string? name, string? type, string? color, bool? isArchived)
    {
        var e = db.Accounts.FirstOrDefault(a => a.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (type is not null) e.Type = type;
        if (color is not null) e.Color = color;
        if (isArchived.HasValue) e.IsArchived = isArchived.Value ? 1 : 0;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.Accounts.FirstOrDefault(a => a.Id == id);
        if (e is null) return false;
        db.Accounts.Remove(e);
        db.SaveChanges();
        return true;
    }
}

public sealed class SqliteCreditCardRepository(FinanceiroDbContext db) : ICreditCardRepository
{
    private static CreditCardRecord Map(CreditCardEntity e) =>
        new(e.Id, e.Name, e.ClosingDay, e.DueDay, e.LimitCents, e.Color, e.IsArchived != 0, e.CreatedAt);

    public List<CreditCardRecord> List(bool includeArchived = false)
    {
        var q = db.CreditCards.AsNoTracking();
        if (!includeArchived) q = q.Where(c => c.IsArchived == 0);
        return q.OrderBy(c => c.Name).ToList().Select(Map).ToList();
    }

    public CreditCardRecord? FindById(long id)
    {
        var e = db.CreditCards.AsNoTracking().FirstOrDefault(c => c.Id == id);
        return e is null ? null : Map(e);
    }

    public CreditCardRecord Create(string name, int closingDay, int dueDay, long? limitCents, string color)
    {
        var e = new CreditCardEntity { Name = name, ClosingDay = closingDay, DueDay = dueDay, LimitCents = limitCents, Color = color, CreatedAt = DateTimeOffset.UtcNow.ToString("O") };
        db.CreditCards.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public CreditCardRecord? Update(long id, string? name, int? closingDay, int? dueDay, long? limitCents, bool updateLimit, string? color, bool? isArchived)
    {
        var e = db.CreditCards.FirstOrDefault(c => c.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (closingDay.HasValue) e.ClosingDay = closingDay.Value;
        if (dueDay.HasValue) e.DueDay = dueDay.Value;
        if (updateLimit) e.LimitCents = limitCents;
        if (color is not null) e.Color = color;
        if (isArchived.HasValue) e.IsArchived = isArchived.Value ? 1 : 0;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.CreditCards.FirstOrDefault(c => c.Id == id);
        if (e is null) return false;
        db.CreditCards.Remove(e);
        db.SaveChanges();
        return true;
    }
}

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

public sealed class SqliteRecurrenceRepository(FinanceiroDbContext db) : IRecurrenceRepository
{
    private static RecurringRuleRecord Map(RecurringRuleEntity e) =>
        new(e.Id, e.Description, e.Type, e.AmountCents, e.Frequency, e.DayOfMonth, e.CategoryId, e.AccountId, e.CreditCardId, e.StartMonth, e.EndMonth, e.IsActive != 0, e.CreatedAt);

    public List<RecurringRuleRecord> List() =>
        db.RecurringRules.AsNoTracking().OrderBy(r => r.Description).ToList().Select(Map).ToList();

    public RecurringRuleRecord? FindById(long id)
    {
        var e = db.RecurringRules.AsNoTracking().FirstOrDefault(r => r.Id == id);
        return e is null ? null : Map(e);
    }

    public RecurringRuleRecord Create(string description, string type, long amountCents, string frequency, int dayOfMonth, long? categoryId, long? accountId, long? creditCardId, string startMonth, string? endMonth)
    {
        var e = new RecurringRuleEntity
        {
            Description = description, Type = type, AmountCents = amountCents, Frequency = frequency,
            DayOfMonth = dayOfMonth, CategoryId = categoryId, AccountId = accountId, CreditCardId = creditCardId,
            StartMonth = startMonth, EndMonth = endMonth, IsActive = 1, CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        db.RecurringRules.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public RecurringRuleRecord? Update(long id, RecurringRulePatch patch)
    {
        var e = db.RecurringRules.FirstOrDefault(r => r.Id == id);
        if (e is null) return null;
        if (patch.Description is not null) e.Description = patch.Description;
        if (patch.Type is not null) e.Type = patch.Type;
        if (patch.AmountCents.HasValue) e.AmountCents = patch.AmountCents.Value;
        if (patch.Frequency is not null) e.Frequency = patch.Frequency;
        if (patch.DayOfMonth.HasValue) e.DayOfMonth = patch.DayOfMonth.Value;
        if (patch.UpdateCategoryId) e.CategoryId = patch.CategoryId;
        if (patch.UpdateAccountId) e.AccountId = patch.AccountId;
        if (patch.UpdateCreditCardId) e.CreditCardId = patch.CreditCardId;
        if (patch.StartMonth is not null) e.StartMonth = patch.StartMonth;
        if (patch.UpdateEndMonth) e.EndMonth = patch.EndMonth;
        if (patch.IsActive.HasValue) e.IsActive = patch.IsActive.Value ? 1 : 0;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.RecurringRules.FirstOrDefault(r => r.Id == id);
        if (e is null) return false;
        db.RecurringRules.Remove(e);
        db.SaveChanges();
        return true;
    }

    public bool IsSkipped(long ruleId, string competenceMonth) =>
        db.RecurringSkips.AsNoTracking().Any(s => s.RecurringRuleId == ruleId && s.CompetenceMonth == competenceMonth);

    public void MarkSkipped(long ruleId, string competenceMonth)
    {
        if (IsSkipped(ruleId, competenceMonth)) return;
        db.RecurringSkips.Add(new RecurringSkipEntity
        {
            RecurringRuleId = ruleId,
            CompetenceMonth = competenceMonth,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        });
        db.SaveChanges();
    }
}

public sealed class SqlitePurchasePlanRepository(FinanceiroDbContext db) : IPurchasePlanRepository
{
    private static PurchasePlanRecord Map(PurchasePlanEntity e) =>
        new(e.Id, e.Name, e.EstimatedAmountCents, e.InstallmentCount, e.CreditCardId, e.CategoryId, e.PlannedStartMonth, e.Priority, e.IsSimulated != 0, e.Status, e.Notes, e.CreatedAt);

    public List<PurchasePlanRecord> List() =>
        db.PurchasePlans.AsNoTracking().OrderBy(p => p.PlannedStartMonth).ThenByDescending(p => p.Id).ToList().Select(Map).ToList();

    public PurchasePlanRecord? FindById(long id)
    {
        var e = db.PurchasePlans.AsNoTracking().FirstOrDefault(p => p.Id == id);
        return e is null ? null : Map(e);
    }

    public PurchasePlanRecord Create(string name, long estimatedAmountCents, int installmentCount, long? creditCardId, long? categoryId, string plannedStartMonth, string priority, bool isSimulated, string? notes)
    {
        var e = new PurchasePlanEntity
        {
            Name = name, EstimatedAmountCents = estimatedAmountCents, InstallmentCount = installmentCount,
            CreditCardId = creditCardId, CategoryId = categoryId, PlannedStartMonth = plannedStartMonth,
            Priority = priority, IsSimulated = isSimulated ? 1 : 0, Status = "planned", Notes = notes,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        db.PurchasePlans.Add(e);
        db.SaveChanges();
        return Map(e);
    }

    public PurchasePlanRecord? Update(long id, string? name, long? estimatedAmountCents, int? installmentCount, bool updateCard, long? creditCardId, bool updateCategory, long? categoryId, string? plannedStartMonth, string? priority, bool? isSimulated, string? status, bool updateNotes, string? notes)
    {
        var e = db.PurchasePlans.FirstOrDefault(p => p.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (estimatedAmountCents.HasValue) e.EstimatedAmountCents = estimatedAmountCents.Value;
        if (installmentCount.HasValue) e.InstallmentCount = installmentCount.Value;
        if (updateCard) e.CreditCardId = creditCardId;
        if (updateCategory) e.CategoryId = categoryId;
        if (plannedStartMonth is not null) e.PlannedStartMonth = plannedStartMonth;
        if (priority is not null) e.Priority = priority;
        if (isSimulated.HasValue) e.IsSimulated = isSimulated.Value ? 1 : 0;
        if (status is not null) e.Status = status;
        if (updateNotes) e.Notes = notes;
        db.SaveChanges();
        return Map(e);
    }

    public bool Delete(long id)
    {
        var e = db.PurchasePlans.FirstOrDefault(p => p.Id == id);
        if (e is null) return false;
        db.PurchasePlans.Remove(e);
        db.SaveChanges();
        return true;
    }
}

public sealed class SqliteSavingsBoxRepository(FinanceiroDbContext db) : ISavingsBoxRepository
{
    private static SavingsBoxRecord Map(SavingsBoxEntity e) =>
        new(e.Id, e.Name, e.TargetAmountCents, e.CurrentAmountCents, e.TargetMonth, e.Color, e.Notes, e.IsArchived != 0, e.CreatedAt);

    private static SavingsBoxMovementRecord MapMov(SavingsBoxMovementEntity e) =>
        new(e.Id, e.BoxId, e.Type, e.AmountCents, e.MovementDate, e.Notes, e.CreatedAt);

    public List<SavingsBoxRecord> List(bool includeArchived = false)
    {
        var q = db.SavingsBoxes.AsNoTracking();
        if (!includeArchived) q = q.Where(b => b.IsArchived == 0);
        return q.OrderBy(b => b.Name).ToList().Select(Map).ToList();
    }

    public SavingsBoxRecord? FindById(long id)
    {
        var e = db.SavingsBoxes.AsNoTracking().FirstOrDefault(b => b.Id == id);
        return e is null ? null : Map(e);
    }

    public List<SavingsBoxMovementRecord> ListMovements(long boxId) =>
        db.SavingsBoxMovements.AsNoTracking()
            .Where(m => m.BoxId == boxId)
            .OrderByDescending(m => m.MovementDate).ThenByDescending(m => m.Id)
            .ToList().Select(MapMov).ToList();

    public SavingsBoxRecord Create(string name, long targetAmountCents, long currentAmountCents, string? targetMonth, string color, string? notes, (string Type, long AmountCents, string MovementDate, string? Notes)? initialMovement)
    {
        using var tx = db.Database.BeginTransaction();
        var now = DateTimeOffset.UtcNow.ToString("O");
        var e = new SavingsBoxEntity
        {
            Name = name, TargetAmountCents = targetAmountCents, CurrentAmountCents = currentAmountCents,
            TargetMonth = targetMonth, Color = color, Notes = notes, CreatedAt = now
        };
        db.SavingsBoxes.Add(e);
        db.SaveChanges();

        if (initialMovement.HasValue)
        {
            db.SavingsBoxMovements.Add(new SavingsBoxMovementEntity
            {
                BoxId = e.Id, Type = initialMovement.Value.Type, AmountCents = initialMovement.Value.AmountCents,
                MovementDate = initialMovement.Value.MovementDate, Notes = initialMovement.Value.Notes, CreatedAt = now
            });
            db.SaveChanges();
        }
        tx.Commit();
        return Map(e);
    }

    public SavingsBoxRecord? Update(long id, string? name, long? targetAmountCents, bool updateTargetMonth, string? targetMonth, string? color, bool updateNotes, string? notes, bool? isArchived)
    {
        var e = db.SavingsBoxes.FirstOrDefault(b => b.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (targetAmountCents.HasValue) e.TargetAmountCents = targetAmountCents.Value;
        if (updateTargetMonth) e.TargetMonth = targetMonth;
        if (color is not null) e.Color = color;
        if (updateNotes) e.Notes = notes;
        if (isArchived.HasValue) e.IsArchived = isArchived.Value ? 1 : 0;
        db.SaveChanges();
        return Map(e);
    }

    public (SavingsBoxRecord Box, SavingsBoxMovementRecord Movement) RecordMovementAtomic(long boxId, string type, long amountCents, string movementDate, string? notes, long nextBalanceCents)
    {
        using var tx = db.Database.BeginTransaction();
        var box = db.SavingsBoxes.First(b => b.Id == boxId);
        box.CurrentAmountCents = nextBalanceCents;
        var mov = new SavingsBoxMovementEntity
        {
            BoxId = boxId, Type = type, AmountCents = amountCents, MovementDate = movementDate,
            Notes = notes, CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        db.SavingsBoxMovements.Add(mov);
        db.SaveChanges();
        tx.Commit();
        return (Map(box), MapMov(mov));
    }

    public bool Delete(long id)
    {
        var e = db.SavingsBoxes.FirstOrDefault(b => b.Id == id);
        if (e is null) return false;
        db.SavingsBoxes.Remove(e);
        db.SaveChanges();
        return true;
    }
}

public sealed class SqliteOverviewMetricsReader(FinanceiroDbContext db) : IOverviewMetricsReader
{
    public int CountCreditCards() => db.CreditCards.Count(c => c.IsArchived == 0);
    public int CountPurchasePlans() => db.PurchasePlans.Count(p => p.Status == "planned");
}

public sealed class SqliteTelegramStateRepository(FinanceiroDbContext db) : ITelegramStateRepository
{
    private const string LastUpdateKey = "last_update_id";

    public long? GetLastUpdateId()
    {
        var row = db.TelegramState.AsNoTracking().FirstOrDefault(s => s.Key == LastUpdateKey);
        return row is not null && long.TryParse(row.Value, out var val) ? val : null;
    }

    public void SetLastUpdateId(long updateId)
    {
        var now = DateTimeOffset.UtcNow.ToString("O");
        var row = db.TelegramState.FirstOrDefault(s => s.Key == LastUpdateKey);
        if (row is null)
            db.TelegramState.Add(new TelegramStateEntity { Key = LastUpdateKey, Value = updateId.ToString(), UpdatedAt = now });
        else
        {
            row.Value = updateId.ToString();
            row.UpdatedAt = now;
        }
        db.SaveChanges();
    }

    public bool IsMessageProcessed(string chatId, long messageId) =>
        db.TelegramProcessedMessages.AsNoTracking().Any(m => m.ChatId == chatId && m.MessageId == messageId);

    public void MarkMessageProcessed(string chatId, long messageId, long updateId)
    {
        if (IsMessageProcessed(chatId, messageId)) return;
        db.TelegramProcessedMessages.Add(new TelegramProcessedMessageEntity
        {
            ChatId = chatId, MessageId = messageId, UpdateId = updateId, CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        });
        db.SaveChanges();
    }
}
