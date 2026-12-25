using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class CategoryService(ICategoryRepository repo)
{
    private static readonly HashSet<string> ValidTypes = ["income", "expense", "both"];

    public List<CategoryRecord> List() => repo.List();

    public CategoryRecord Create(string name, string type, string color)
    {
        var trimmed = name.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("O nome da categoria é obrigatório.");
        if (!ValidTypes.Contains(type)) throw new ValidationError("Tipo de categoria inválido.");
        return repo.Create(trimmed, type, string.IsNullOrWhiteSpace(color) ? "#64748b" : color.Trim());
    }

    public CategoryRecord Update(long id, string? name, string? type, string? color)
    {
        string? trimmedName = null;
        if (name is not null)
        {
            trimmedName = name.Trim();
            if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome da categoria não pode ser vazio.");
        }
        if (type is not null && !ValidTypes.Contains(type)) throw new ValidationError("Tipo de categoria inválido.");

        return repo.Update(id, trimmedName, type, color?.Trim())
            ?? throw new NotFoundError("Categoria não encontrada.");
    }

    public void Delete(long id)
    {
        if (!repo.Delete(id)) throw new NotFoundError("Categoria não encontrada.");
    }
}

public sealed class AccountService(IAccountRepository repo)
{
    private static readonly HashSet<string> ValidTypes = ["checking", "wallet", "savings", "other"];

    public List<AccountRecord> List(bool includeArchived = false) => repo.List(includeArchived);

    public AccountRecord Create(string name, string type, string color)
    {
        var trimmed = name.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("O nome da conta é obrigatório.");
        if (!ValidTypes.Contains(type)) throw new ValidationError("Tipo de conta inválido.");
        return repo.Create(trimmed, type, string.IsNullOrWhiteSpace(color) ? "#0ea5e9" : color.Trim());
    }

    public AccountRecord Update(long id, string? name, string? type, string? color, bool? isArchived)
    {
        string? trimmedName = null;
        if (name is not null)
        {
            trimmedName = name.Trim();
            if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome da conta não pode ser vazio.");
        }
        if (type is not null && !ValidTypes.Contains(type)) throw new ValidationError("Tipo de conta inválido.");

        return repo.Update(id, trimmedName, type, color?.Trim(), isArchived)
            ?? throw new NotFoundError("Conta não encontrada.");
    }

    public void Delete(long id)
    {
        if (!repo.Delete(id)) throw new NotFoundError("Conta não encontrada.");
    }
}

public sealed record CardInvoiceSummary(
    CreditCardRecord Card,
    string Month,
    long TotalCents,
    long PaidCents,
    long PendingCents,
    List<TransactionRecord> Items);

public sealed class CreditCardService(ICreditCardRepository cardRepo, ITransactionRepository txRepo)
{
    private static void AssertDay(int day, string label)
    {
        if (day < 1 || day > 31) throw new ValidationError($"O campo \"{label}\" deve estar entre 1 e 31.");
    }

    public List<CreditCardRecord> List(bool includeArchived = false) => cardRepo.List(includeArchived);

    public CreditCardRecord Create(string name, int closingDay, int dueDay, long? limitCents, string color)
    {
        var trimmed = name.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("O nome do cartão é obrigatório.");
        AssertDay(closingDay, "dia de fechamento");
        AssertDay(dueDay, "dia de vencimento");
        if (limitCents.HasValue) Money.AssertPositiveCents(limitCents.Value, "limite");
        return cardRepo.Create(trimmed, closingDay, dueDay, limitCents, string.IsNullOrWhiteSpace(color) ? "#8b5cf6" : color.Trim());
    }

    public CreditCardRecord Update(
        long id,
        string? name,
        int? closingDay,
        int? dueDay,
        long? limitCents,
        bool updateLimit,
        string? color,
        bool? isArchived)
    {
        var existing = cardRepo.FindById(id) ?? throw new NotFoundError("Cartão não encontrado.");
        string? trimmedName = null;
        if (name is not null)
        {
            trimmedName = name.Trim();
            if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome do cartão não pode ser vazio.");
        }
        if (closingDay.HasValue) AssertDay(closingDay.Value, "dia de fechamento");
        if (dueDay.HasValue) AssertDay(dueDay.Value, "dia de vencimento");
        if (updateLimit && limitCents.HasValue) Money.AssertPositiveCents(limitCents.Value, "limite");

        var nextColor = color is not null ? (string.IsNullOrWhiteSpace(color) ? existing.Color : color.Trim()) : null;
        return cardRepo.Update(id, trimmedName, closingDay, dueDay, limitCents, updateLimit, nextColor, isArchived)
            ?? throw new NotFoundError("Cartão não encontrado.");
    }

    public void Delete(long id)
    {
        if (!cardRepo.Delete(id)) throw new NotFoundError("Cartão não encontrado.");
    }

    public CardInvoiceSummary GetInvoice(long cardId, string month)
    {
        Dates.AssertMonthKey(month, "month");
        var card = cardRepo.FindById(cardId) ?? throw new NotFoundError("Cartão não encontrado.");
        var items = txRepo.ListByFilter(new TransactionFilter(month, CreditCardId: cardId));
        long total = 0, paid = 0, pending = 0;
        foreach (var item in items)
        {
            total += item.AmountCents;
            if (item.Status == "paid") paid += item.AmountCents;
            else pending += item.AmountCents;
        }
        return new CardInvoiceSummary(card, month, total, paid, pending, items);
    }

    public int PayInvoice(long cardId, string month)
    {
        Dates.AssertMonthKey(month, "month");
        if (cardRepo.FindById(cardId) is null) throw new NotFoundError("Cartão não encontrado.");
        return txRepo.MarkCardInvoicePaid(cardId, month);
    }
}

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

        int? closingDay = null;
        if (creditCardId.HasValue)
        {
            var card = cardReader.FindById(creditCardId.Value) ?? throw new NotFoundError("Cartão informado não encontrado.");
            closingDay = card.ClosingDay;
        }
        if (categoryId.HasValue && categoryReader.FindById(categoryId.Value) is null)
            throw new NotFoundError("Categoria informada não encontrada.");
        if (accountId.HasValue && accountReader is not null && accountReader.FindById(accountId.Value) is null)
            throw new NotFoundError("Conta informada não encontrada.");

        var schedule = CreditCardLogic.BuildInstallmentSchedule(
            totalAmountCents,
            installmentCount,
            purchaseDate,
            paidInstallmentsCount,
            closingDay,
            firstCompetenceMonth);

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
            Notes: string.IsNullOrWhiteSpace(notes) ? null : notes.Trim())).ToList();

        return repo.CreateGroupWithTransactions(
            trimmed, totalAmountCents, installmentCount, creditCardId, categoryId, purchaseDate, schedule.FirstCompetenceMonth, drafts);
    }

    public void DeleteGroup(long id)
    {
        if (!repo.DeleteGroup(id)) throw new NotFoundError("Parcelamento não encontrado.");
    }
}

public sealed class RecurrenceService(
    IRecurrenceRepository repo,
    ITransactionRepository txRepo,
    ICategoryReader categoryReader,
    IAccountReader accountReader,
    ICreditCardReader cardReader)
{
    public List<RecurringRuleRecord> List() => repo.List();

    public RecurringRuleRecord Create(
        string description,
        string type,
        long amountCents,
        string frequency,
        int dayOfMonth,
        long? categoryId,
        long? accountId,
        long? creditCardId,
        string startMonth,
        string? endMonth = null,
        string initialStatus = "pending")
    {
        var trimmed = description.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("A descrição da recorrência é obrigatória.");
        Money.AssertPositiveCents(amountCents, "amountCents");
        if (dayOfMonth < 1 || dayOfMonth > 31) throw new ValidationError("O dia do mês deve estar entre 1 e 31.");
        Dates.AssertMonthKey(startMonth, "startMonth");
        if (!string.IsNullOrEmpty(endMonth))
        {
            Dates.AssertMonthKey(endMonth, "endMonth");
            if (Dates.CompareMonths(endMonth, startMonth) < 0)
                throw new ValidationError("O mês final não pode ser anterior ao mês inicial.");
        }
        if (categoryId.HasValue && categoryReader.FindById(categoryId.Value) is null)
            throw new NotFoundError("Categoria informada não encontrada.");
        if (accountId.HasValue && accountReader.FindById(accountId.Value) is null)
            throw new NotFoundError("Conta informada não encontrada.");
        if (creditCardId.HasValue && cardReader.FindById(creditCardId.Value) is null)
            throw new NotFoundError("Cartão informado não encontrado.");

        var created = repo.Create(trimmed, type, amountCents, frequency, dayOfMonth, categoryId, accountId, creditCardId, startMonth, endMonth);
        MaterializeSingle(created, startMonth, initialStatus);
        return created;
    }

    public RecurringRuleRecord Update(long id, RecurringRulePatch patch)
    {
        var existing = repo.FindById(id) ?? throw new NotFoundError("Recorrência não encontrada.");
        if (patch.Description is not null && string.IsNullOrWhiteSpace(patch.Description))
            throw new ValidationError("A descrição não pode ser vazia.");
        if (patch.AmountCents.HasValue) Money.AssertPositiveCents(patch.AmountCents.Value, "amountCents");
        if (patch.DayOfMonth is < 1 or > 31) throw new ValidationError("O dia do mês deve estar entre 1 e 31.");
        if (patch.StartMonth is not null) Dates.AssertMonthKey(patch.StartMonth, "startMonth");
        if (patch.UpdateEndMonth && !string.IsNullOrEmpty(patch.EndMonth)) Dates.AssertMonthKey(patch.EndMonth, "endMonth");
        if (patch.UpdateCategoryId && patch.CategoryId.HasValue && categoryReader.FindById(patch.CategoryId.Value) is null)
            throw new NotFoundError("Categoria informada não encontrada.");
        if (patch.UpdateAccountId && patch.AccountId.HasValue && accountReader.FindById(patch.AccountId.Value) is null)
            throw new NotFoundError("Conta informada não encontrada.");
        if (patch.UpdateCreditCardId && patch.CreditCardId.HasValue && cardReader.FindById(patch.CreditCardId.Value) is null)
            throw new NotFoundError("Cartão informado não encontrado.");

        var cleanPatch = patch with { Description = patch.Description?.Trim() };
        var updated = repo.Update(id, cleanPatch) ?? throw new NotFoundError("Recorrência não encontrada.");
        txRepo.UpdatePendingByRecurringRule(id, existing.StartMonth, cleanPatch);
        return updated;
    }

    public void Delete(long id)
    {
        if (!repo.Delete(id)) throw new NotFoundError("Recorrência não encontrada.");
    }

    public List<TransactionRecord> MaterializeMonth(string month)
    {
        Dates.AssertMonthKey(month, "month");
        var created = new List<TransactionRecord>();
        foreach (var rule in repo.List())
        {
            var tx = MaterializeSingle(rule, month, "pending");
            if (tx is not null) created.Add(tx);
        }
        return created;
    }

    public void EnsureMonthMaterialized(string month) => MaterializeMonth(month);

    private TransactionRecord? MaterializeSingle(RecurringRuleRecord rule, string month, string initialStatus)
    {
        if (!RecurrenceLogic.DoesRuleApplyToMonth(rule, month)) return null;
        if (repo.IsSkipped(rule.Id, month)) return null;
        if (txRepo.FindByRecurringRuleAndMonth(rule.Id, month) is not null) return null;

        return txRepo.Create(new CreateTransactionData(
            Description: rule.Description,
            Type: rule.Type,
            AmountCents: rule.AmountCents,
            TransactionDate: Dates.BuildDateInMonth(month, rule.DayOfMonth),
            CompetenceMonth: month,
            Status: initialStatus,
            CategoryId: rule.CategoryId,
            AccountId: rule.AccountId,
            CreditCardId: rule.CreditCardId,
            RecurringRuleId: rule.Id,
            Source: "recurring"));
    }
}

public sealed class TransactionService(
    ITransactionRepository repo,
    ICategoryReader categoryReader,
    IAccountReader accountReader,
    ICreditCardReader? cardReader = null,
    RecurrenceService? recurrenceService = null,
    IRecurrenceSkipRecorder? skipRecorder = null,
    IRecurrenceRepository? ruleUpdater = null)
{
    public List<TransactionRecord> List(TransactionFilter filter)
    {
        Dates.AssertMonthKey(filter.Month, "month");
        recurrenceService?.EnsureMonthMaterialized(filter.Month);
        return repo.ListByFilter(filter);
    }

    public TransactionRecord Create(
        string description,
        string type,
        long amountCents,
        string transactionDate,
        string status,
        string? competenceMonth = null,
        long? categoryId = null,
        long? accountId = null,
        long? creditCardId = null,
        string source = "manual",
        string? notes = null)
    {
        var trimmed = description.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("A descrição do lançamento é obrigatória.");
        Money.AssertPositiveCents(amountCents, "amountCents");
        Dates.AssertDateKey(transactionDate, "transactionDate");

        if (categoryId.HasValue && categoryReader.FindById(categoryId.Value) is null)
            throw new NotFoundError("Categoria informada não encontrada.");
        if (accountId.HasValue && accountReader.FindById(accountId.Value) is null)
            throw new NotFoundError("Conta informada não encontrada.");

        int? closingDay = null;
        if (creditCardId.HasValue && cardReader is not null)
        {
            var card = cardReader.FindById(creditCardId.Value) ?? throw new NotFoundError("Cartão informado não encontrado.");
            closingDay = card.ClosingDay;
        }

        var resolvedMonth = !string.IsNullOrWhiteSpace(competenceMonth)
            ? Dates.AssertMonthKey(competenceMonth, "competenceMonth")
            : closingDay.HasValue
                ? CreditCardLogic.CalculateInvoiceMonth(transactionDate, closingDay.Value)
                : Dates.MonthKeyFromDate(transactionDate);

        return repo.Create(new CreateTransactionData(
            Description: trimmed,
            Type: type,
            AmountCents: amountCents,
            TransactionDate: transactionDate,
            CompetenceMonth: resolvedMonth,
            Status: status,
            CategoryId: categoryId,
            AccountId: accountId,
            CreditCardId: creditCardId,
            Source: source,
            Notes: string.IsNullOrWhiteSpace(notes) ? null : notes.Trim()));
    }

    public TransactionRecord Update(long id, UpdateTransactionData patch, bool applyToFuture = true)
    {
        var existing = repo.FindById(id) ?? throw new NotFoundError("Lançamento não encontrado.");
        if (patch.Description is not null && string.IsNullOrWhiteSpace(patch.Description))
            throw new ValidationError("A descrição não pode ser vazia.");
        if (patch.AmountCents.HasValue) Money.AssertPositiveCents(patch.AmountCents.Value, "amountCents");
        if (patch.TransactionDate is not null) Dates.AssertDateKey(patch.TransactionDate, "transactionDate");
        if (patch.CompetenceMonth is not null) Dates.AssertMonthKey(patch.CompetenceMonth, "competenceMonth");
        if (patch.UpdateCategoryId && patch.CategoryId.HasValue && categoryReader.FindById(patch.CategoryId.Value) is null)
            throw new NotFoundError("Categoria informada não encontrada.");
        if (patch.UpdateAccountId && patch.AccountId.HasValue && accountReader.FindById(patch.AccountId.Value) is null)
            throw new NotFoundError("Conta informada não encontrada.");
        if (patch.UpdateCreditCardId && patch.CreditCardId.HasValue && cardReader is not null && cardReader.FindById(patch.CreditCardId.Value) is null)
            throw new NotFoundError("Cartão informado não encontrado.");

        var cleanPatch = patch with
        {
            Description = patch.Description?.Trim(),
            Notes = patch.UpdateNotes ? (string.IsNullOrWhiteSpace(patch.Notes) ? null : patch.Notes.Trim()) : null
        };

        var updated = repo.Update(id, cleanPatch) ?? throw new NotFoundError("Lançamento não encontrado.");

        if (existing.RecurringRuleId.HasValue && applyToFuture)
        {
            var rulePatch = new RecurringRulePatch(
                Description: cleanPatch.Description,
                Type: cleanPatch.Type,
                AmountCents: cleanPatch.AmountCents,
                DayOfMonth: cleanPatch.TransactionDate is not null ? int.Parse(cleanPatch.TransactionDate.Substring(8, 2)) : null,
                UpdateCategoryId: cleanPatch.UpdateCategoryId,
                CategoryId: cleanPatch.CategoryId,
                UpdateAccountId: cleanPatch.UpdateAccountId,
                AccountId: cleanPatch.AccountId,
                UpdateCreditCardId: cleanPatch.UpdateCreditCardId,
                CreditCardId: cleanPatch.CreditCardId);

            if (rulePatch.Description is not null || rulePatch.Type is not null || rulePatch.AmountCents.HasValue ||
                rulePatch.DayOfMonth.HasValue || rulePatch.UpdateCategoryId || rulePatch.UpdateAccountId || rulePatch.UpdateCreditCardId)
            {
                ruleUpdater?.Update(existing.RecurringRuleId.Value, rulePatch);
                repo.UpdatePendingByRecurringRule(existing.RecurringRuleId.Value, existing.CompetenceMonth, rulePatch);
            }
        }

        return updated;
    }

    public TransactionRecord UpdateStatus(long id, string status) =>
        repo.UpdateStatus(id, status) ?? throw new NotFoundError("Lançamento não encontrado.");

    public void Delete(long id)
    {
        var existing = repo.FindById(id) ?? throw new NotFoundError("Lançamento não encontrado.");
        if (existing.RecurringRuleId.HasValue)
            skipRecorder?.MarkSkipped(existing.RecurringRuleId.Value, existing.CompetenceMonth);
        repo.Delete(id);
    }
}

public sealed record OverviewCounts(int Categories, int CreditCards, int PurchasePlans, int MonthTransactions);
public sealed record OverviewResult(string Month, MonthlySummary Summary, OverviewCounts Counts);

public sealed class OverviewService(
    ITransactionReader txReader,
    ICategoryReader categoryReader,
    IOverviewMetricsReader metricsReader,
    IClock clock,
    RecurrenceService? recurrenceService = null)
{
    public OverviewResult GetMonthlyOverview(string? monthParam = null)
    {
        var month = !string.IsNullOrWhiteSpace(monthParam)
            ? Dates.AssertMonthKey(monthParam, "month")
            : clock.CurrentMonthKey();
        recurrenceService?.EnsureMonthMaterialized(month);
        var items = txReader.ListByFilter(new TransactionFilter(month));

        return new OverviewResult(
            month,
            OverviewLogic.CalculateMonthlySummary(items),
            new OverviewCounts(
                categoryReader.Count(),
                metricsReader.CountCreditCards(),
                metricsReader.CountPurchasePlans(),
                items.Count));
    }
}

public sealed class ProjectionService(
    ITransactionReader txReader,
    IRecurrenceRepository recurrenceRepo,
    IPurchasePlanRepository planRepo,
    IClock clock)
{
    public (string StartMonth, int Months, List<MonthlyProjectionPoint> Points) GetProjection(string? startMonthParam, int monthsCount = 6)
    {
        var startMonth = !string.IsNullOrWhiteSpace(startMonthParam)
            ? Dates.AssertMonthKey(startMonthParam, "startMonth")
            : clock.CurrentMonthKey();
        var clamped = monthsCount is >= 1 and <= 24 ? monthsCount : 6;
        var endMonth = Dates.AddMonths(startMonth, clamped - 1);

        var txs = txReader.ListByMonthRange(startMonth, endMonth);
        var rules = recurrenceRepo.List();
        var plans = planRepo.List();

        return (startMonth, clamped, ProjectionLogic.BuildTimeline(startMonth, clamped, txs, rules, plans));
    }
}

public sealed class PurchasePlanService(
    IPurchasePlanRepository repo,
    ICategoryReader categoryReader,
    ICreditCardReader cardReader,
    ITransactionRepository txRepo,
    InstallmentService installmentService,
    IClock clock)
{
    public List<PurchasePlanRecord> List() => repo.List();

    public PurchasePlanRecord Create(
        string name,
        long estimatedAmountCents,
        int installmentCount,
        string plannedStartMonth,
        long? creditCardId = null,
        long? categoryId = null,
        string priority = "medium",
        bool isSimulated = true,
        string? notes = null)
    {
        var trimmed = name.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("O nome do plano é obrigatório.");
        Money.AssertPositiveCents(estimatedAmountCents, "estimatedAmountCents");
        if (installmentCount < 1 || installmentCount > 120) throw new ValidationError("O número de parcelas deve estar entre 1 e 120.");
        Dates.AssertMonthKey(plannedStartMonth, "plannedStartMonth");
        if (creditCardId.HasValue && cardReader.FindById(creditCardId.Value) is null)
            throw new NotFoundError("Cartão informado não encontrado.");
        if (categoryId.HasValue && categoryReader.FindById(categoryId.Value) is null)
            throw new NotFoundError("Categoria informada não encontrada.");

        return repo.Create(trimmed, estimatedAmountCents, installmentCount, creditCardId, categoryId, plannedStartMonth, priority, isSimulated, notes?.Trim());
    }

    public PurchasePlanRecord Update(
        long id,
        string? name,
        long? estimatedAmountCents,
        int? installmentCount,
        bool updateCard,
        long? creditCardId,
        bool updateCategory,
        long? categoryId,
        string? plannedStartMonth,
        string? priority,
        bool? isSimulated,
        string? status,
        bool updateNotes,
        string? notes)
    {
        if (name is not null && string.IsNullOrWhiteSpace(name)) throw new ValidationError("O nome do plano não pode ser vazio.");
        if (estimatedAmountCents.HasValue) Money.AssertPositiveCents(estimatedAmountCents.Value, "estimatedAmountCents");
        if (installmentCount is < 1 or > 120) throw new ValidationError("O número de parcelas deve estar entre 1 e 120.");
        if (plannedStartMonth is not null) Dates.AssertMonthKey(plannedStartMonth, "plannedStartMonth");
        if (updateCard && creditCardId.HasValue && cardReader.FindById(creditCardId.Value) is null)
            throw new NotFoundError("Cartão informado não encontrado.");
        if (updateCategory && categoryId.HasValue && categoryReader.FindById(categoryId.Value) is null)
            throw new NotFoundError("Categoria informada não encontrada.");

        return repo.Update(id, name?.Trim(), estimatedAmountCents, installmentCount, updateCard, creditCardId, updateCategory, categoryId, plannedStartMonth, priority, isSimulated, status, updateNotes, notes?.Trim())
            ?? throw new NotFoundError("Plano de compra não encontrado.");
    }

    public (PurchasePlanRecord Plan, object Created) ConvertToPurchase(long id, string? purchaseDateParam = null, string? firstCompetenceMonthParam = null)
    {
        var plan = repo.FindById(id) ?? throw new NotFoundError("Plano de compra não encontrado.");
        if (plan.Status == "converted") throw new ConflictError("Este plano já foi efetivado anteriormente.");

        var purchaseDate = !string.IsNullOrWhiteSpace(purchaseDateParam)
            ? Dates.AssertDateKey(purchaseDateParam, "purchaseDate")
            : clock.TodayDateKey();
        var firstMonth = !string.IsNullOrWhiteSpace(firstCompetenceMonthParam)
            ? Dates.AssertMonthKey(firstCompetenceMonthParam, "firstCompetenceMonth")
            : plan.PlannedStartMonth;

        object created;
        if (plan.InstallmentCount > 1)
        {
            var result = installmentService.CreatePurchase(
                plan.Name,
                plan.EstimatedAmountCents,
                plan.InstallmentCount,
                purchaseDate,
                creditCardId: plan.CreditCardId,
                categoryId: plan.CategoryId,
                firstCompetenceMonth: firstMonth,
                source: "plan",
                notes: plan.Notes);
            created = new { group = result.Group, transactions = result.Transactions };
        }
        else
        {
            created = txRepo.Create(new CreateTransactionData(
                Description: plan.Name,
                Type: "expense",
                AmountCents: plan.EstimatedAmountCents,
                TransactionDate: purchaseDate,
                CompetenceMonth: firstMonth,
                Status: "pending",
                CategoryId: plan.CategoryId,
                CreditCardId: plan.CreditCardId,
                Source: "plan",
                Notes: plan.Notes));
        }

        var updated = repo.Update(id, null, null, null, false, null, false, null, null, null, false, "converted", false, null)!;
        return (updated, created);
    }

    public void Delete(long id)
    {
        if (!repo.Delete(id)) throw new NotFoundError("Plano de compra não encontrado.");
    }
}

public sealed class SavingsBoxService(
    ISavingsBoxRepository repo,
    IClock clock,
    TransactionService? transactionService = null,
    RecurrenceService? recurrenceService = null)
{
    public (List<SavingsBoxSummary> Items, long TotalSavedCents, long TotalTargetCents) List(bool includeArchived = false)
    {
        var currentMonth = clock.CurrentMonthKey();
        var items = repo.List(includeArchived).Select(b => SavingsBoxLogic.CalculateSummary(b, currentMonth)).ToList();
        return (items, items.Sum(b => b.CurrentAmountCents), items.Sum(b => b.TargetAmountCents));
    }

    public List<SavingsBoxMovementRecord> ListMovements(long boxId)
    {
        if (repo.FindById(boxId) is null) throw new NotFoundError("Caixinha não encontrada.");
        return repo.ListMovements(boxId);
    }

    public SavingsBoxSummary Create(
        string name,
        long targetAmountCents,
        long initialAmountCents = 0,
        string? targetMonth = null,
        long? monthlyContributionCents = null,
        bool createRecurringExpense = false,
        string? color = null,
        string? notes = null)
    {
        var trimmed = name.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("O nome da caixinha é obrigatório.");
        Money.AssertPositiveCents(targetAmountCents, "targetAmountCents");
        if (initialAmountCents < 0) throw new ValidationError("O valor inicial não pode ser negativo.");
        if (monthlyContributionCents.HasValue) Money.AssertPositiveCents(monthlyContributionCents.Value, "monthlyContributionCents");

        var currentMonth = clock.CurrentMonthKey();
        string? resolvedMonth = !string.IsNullOrWhiteSpace(targetMonth)
            ? Dates.AssertMonthKey(targetMonth, "targetMonth")
            : null;

        var remaining = Math.Max(0, targetAmountCents - initialAmountCents);
        if (resolvedMonth is null && monthlyContributionCents.HasValue && remaining > 0)
        {
            var monthsNeeded = (int)Math.Ceiling((double)remaining / monthlyContributionCents.Value);
            resolvedMonth = Dates.AddMonths(currentMonth, Math.Max(0, monthsNeeded - 1));
        }

        var created = repo.Create(
            trimmed,
            targetAmountCents,
            initialAmountCents,
            resolvedMonth,
            string.IsNullOrWhiteSpace(color) ? "#15803d" : color.Trim(),
            string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            initialAmountCents > 0 ? ("deposit", initialAmountCents, clock.TodayDateKey(), "Saldo inicial da caixinha") : null);

        if (createRecurringExpense && monthlyContributionCents.HasValue && recurrenceService is not null)
        {
            var day = int.Parse(clock.TodayDateKey().Substring(8, 2));
            recurrenceService.Create(
                $"Aporte meta: {trimmed}",
                "expense",
                monthlyContributionCents.Value,
                "monthly",
                day,
                null,
                null,
                null,
                currentMonth,
                resolvedMonth,
                "pending");
        }

        return SavingsBoxLogic.CalculateSummary(created, currentMonth);
    }

    public SavingsBoxSummary Update(
        long id,
        string? name,
        long? targetAmountCents,
        bool updateTargetMonth,
        string? targetMonth,
        string? color,
        bool updateNotes,
        string? notes,
        bool? isArchived)
    {
        var existing = repo.FindById(id) ?? throw new NotFoundError("Caixinha não encontrada.");
        if (name is not null && string.IsNullOrWhiteSpace(name)) throw new ValidationError("O nome da caixinha não pode ser vazio.");
        if (targetAmountCents.HasValue) Money.AssertPositiveCents(targetAmountCents.Value, "targetAmountCents");
        if (updateTargetMonth && !string.IsNullOrEmpty(targetMonth)) Dates.AssertMonthKey(targetMonth, "targetMonth");

        var updated = repo.Update(
            id,
            name?.Trim(),
            targetAmountCents,
            updateTargetMonth,
            string.IsNullOrWhiteSpace(targetMonth) ? null : targetMonth,
            color is not null ? (string.IsNullOrWhiteSpace(color) ? existing.Color : color.Trim()) : null,
            updateNotes,
            string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            isArchived) ?? throw new NotFoundError("Caixinha não encontrada.");

        return SavingsBoxLogic.CalculateSummary(updated, clock.CurrentMonthKey());
    }

    public (SavingsBoxSummary Box, SavingsBoxMovementRecord Movement) RecordMovement(
        long boxId,
        string type,
        long amountCents,
        string? movementDate = null,
        string? notes = null,
        bool createTransaction = false)
    {
        var existing = repo.FindById(boxId) ?? throw new NotFoundError("Caixinha não encontrada.");
        Money.AssertPositiveCents(amountCents, "amountCents");
        var date = !string.IsNullOrWhiteSpace(movementDate)
            ? Dates.AssertDateKey(movementDate, "movementDate")
            : clock.TodayDateKey();

        long nextBalance;
        if (type == "deposit")
        {
            nextBalance = existing.CurrentAmountCents + amountCents;
        }
        else
        {
            if (existing.CurrentAmountCents < amountCents)
                throw new ValidationError("Saldo insuficiente na caixinha para este resgate.");
            nextBalance = existing.CurrentAmountCents - amountCents;
        }

        var (box, movement) = repo.RecordMovementAtomic(
            boxId, type, amountCents, date, string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(), nextBalance);

        if (createTransaction && transactionService is not null)
        {
            var isDeposit = type == "deposit";
            transactionService.Create(
                isDeposit ? $"Aporte caixinha: {existing.Name}" : $"Resgate caixinha: {existing.Name}",
                isDeposit ? "expense" : "income",
                amountCents,
                date,
                "paid",
                notes: notes);
        }

        return (SavingsBoxLogic.CalculateSummary(box, clock.CurrentMonthKey()), movement);
    }

    public void Delete(long id)
    {
        if (!repo.Delete(id)) throw new NotFoundError("Caixinha não encontrada.");
    }
}

public sealed record BackupFileInfo(string Filename, long SizeBytes, string CreatedAt);
public sealed record ImportCsvCommitRow(
    string TransactionDate,
    string Description,
    string Type,
    long AmountCents,
    string? Status = null,
    string? CompetenceMonth = null,
    long? CategoryId = null,
    long? AccountId = null,
    long? CreditCardId = null);

public sealed class BackupOptions
{
    public string BackupDir { get; init; } = Path.GetFullPath("./data/backups");
    public int RetentionCount { get; init; } = 10;
    public long SnapshotCooldownMs { get; init; } = 60_000;
}

public sealed class ImportExportService(
    IReadOnlyList<ICsvStatementParser> parsers,
    ITransactionRepository txRepo,
    ICategoryReader categoryReader,
    IAccountReader accountReader,
    ICreditCardReader cardReader,
    IBackupProvider backupProvider,
    IClock clock,
    BackupOptions options)
{
    private long _lastSnapshotMs;

    private ICsvStatementParser ResolveParser(string? parserId)
    {
        if (string.IsNullOrWhiteSpace(parserId)) return parsers[0];
        return parsers.FirstOrDefault(p => p.Id == parserId)
            ?? throw new ValidationError($"Parser CSV não encontrado: {parserId}.");
    }

    public CsvParseResult PreviewCsv(string csvText, string? parserId = null, CsvColumnMapping? mapping = null) =>
        ResolveParser(parserId).Parse(csvText, mapping);

    public List<TransactionRecord> CommitCsv(
        IReadOnlyList<ImportCsvCommitRow> rows,
        long? defaultCreditCardId = null,
        long? defaultAccountId = null,
        long? defaultCategoryId = null)
    {
        if (rows.Count == 0) throw new ValidationError("Nenhuma linha selecionada para importação.");

        var cards = cardReader.List().ToDictionary(c => c.Id);
        if (defaultCreditCardId.HasValue && !cards.ContainsKey(defaultCreditCardId.Value))
            throw new NotFoundError("Cartão padrão não encontrado.");
        if (defaultAccountId.HasValue && accountReader.FindById(defaultAccountId.Value) is null)
            throw new NotFoundError("Conta padrão não encontrada.");
        if (defaultCategoryId.HasValue && categoryReader.FindById(defaultCategoryId.Value) is null)
            throw new NotFoundError("Categoria padrão não encontrada.");

        var drafts = rows.Select(row =>
        {
            Dates.AssertDateKey(row.TransactionDate, "transactionDate");
            Money.AssertPositiveCents(row.AmountCents, "amountCents");
            var cardId = row.CreditCardId ?? defaultCreditCardId;
            var competenceMonth = !string.IsNullOrWhiteSpace(row.CompetenceMonth)
                ? Dates.AssertMonthKey(row.CompetenceMonth, "competenceMonth")
                : cardId.HasValue && cards.TryGetValue(cardId.Value, out var card)
                    ? CreditCardLogic.CalculateInvoiceMonth(row.TransactionDate, card.ClosingDay)
                    : Dates.MonthKeyFromDate(row.TransactionDate);

            return new CreateTransactionData(
                Description: row.Description.Trim(),
                Type: row.Type,
                AmountCents: row.AmountCents,
                TransactionDate: row.TransactionDate,
                CompetenceMonth: competenceMonth,
                Status: row.Status ?? "paid",
                CategoryId: row.CategoryId ?? defaultCategoryId,
                AccountId: row.AccountId ?? defaultAccountId,
                CreditCardId: cardId,
                Source: "csv");
        }).ToList();

        return txRepo.CreateMany(drafts);
    }

    public string ExportMonthCsv(string month)
    {
        Dates.AssertMonthKey(month, "month");
        var items = txRepo.ListByFilter(new TransactionFilter(month));
        var cats = categoryReader.List();
        return CsvSerializer.SerializeTransactions(items, cats);
    }

    public string GetCsvTemplate() => CsvSerializer.GenerateTemplate();

    public async Task<BackupFileInfo> CreateBackupAsync(string prefix, CancellationToken ct = default)
    {
        Directory.CreateDirectory(options.BackupDir);
        var stamp = DateTime.Now.ToString("yyyy-MM-dd_HH-mm-ss");
        var filename = $"financeiro-{prefix}-{stamp}.db";
        var fullPath = Path.Combine(options.BackupDir, filename);

        await backupProvider.BackupToFileAsync(fullPath, ct);
        PruneOldBackups();

        var info = new FileInfo(fullPath);
        return new BackupFileInfo(filename, info.Length, clock.NowIso());
    }

    public async Task<(bool Created, BackupFileInfo? Backup)> CreateSnapshotAsync(bool force = false, CancellationToken ct = default)
    {
        var nowMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        if (!force && options.SnapshotCooldownMs > 0 && nowMs - _lastSnapshotMs < options.SnapshotCooldownMs)
            return (false, null);

        var backup = await CreateBackupAsync("snapshot", ct);
        _lastSnapshotMs = nowMs;
        return (true, backup);
    }

    public List<BackupFileInfo> ListBackups()
    {
        if (!Directory.Exists(options.BackupDir)) return [];
        return Directory.GetFiles(options.BackupDir, "*.db")
            .Select(p => new FileInfo(p))
            .OrderByDescending(f => f.LastWriteTimeUtc)
            .Select(f => new BackupFileInfo(f.Name, f.Length, f.LastWriteTimeUtc.ToString("O")))
            .ToList();
    }

    public string ResolveBackupPath(string filename)
    {
        if (string.IsNullOrWhiteSpace(filename) || filename.Contains("..") || filename.Contains('/') || filename.Contains('\\') || !filename.EndsWith(".db"))
            throw new ValidationError("Nome de backup inválido.");
        var fullPath = Path.Combine(options.BackupDir, filename);
        if (!File.Exists(fullPath)) throw new NotFoundError("Arquivo de backup não encontrado.");
        return fullPath;
    }

    private void PruneOldBackups()
    {
        var files = Directory.GetFiles(options.BackupDir, "*.db")
            .Select(p => new FileInfo(p))
            .OrderByDescending(f => f.LastWriteTimeUtc)
            .ToList();

        foreach (var file in files.Skip(Math.Max(1, options.RetentionCount)))
        {
            try { file.Delete(); } catch { /* ignore */ }
        }
    }
}
