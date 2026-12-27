using Financeiro.Domain;

namespace Financeiro.Application;

public sealed record InstallmentGroupDetailResult(
    InstallmentGroupRecord Group,
    InstallmentGroupSummary Summary,
    List<TransactionRecord> Transactions);

public sealed record AdvanceInstallmentsResult(
    InstallmentGroupRecord Group,
    List<TransactionRecord> AdvancedTransactions,
    long TotalOriginalCents,
    long TotalDiscountCents,
    long TotalFinalCents,
    IReadOnlyList<string> FreedMonths);

public sealed class InstallmentService(
    IInstallmentRepository installmentRepository,
    ICreditCardReader creditCardReader,
    ICategoryReader categoryReader,
    IAccountReader? accountReader = null,
    ITransactionReader? transactionReader = null,
    IClock? clock = null)
{
    public List<InstallmentGroupRecord> ListGroups() => installmentRepository.ListGroups();

    public List<InstallmentGroupSummary> ListGroupSummaries(string? referenceMonth = null)
    {
        var month = ResolveMonth(referenceMonth);
        var groups = installmentRepository.ListGroups();
        var txByGroup = installmentRepository.ListAllInstallmentTransactions()
            .Where(tx => tx.InstallmentGroupId.HasValue)
            .GroupBy(tx => tx.InstallmentGroupId!.Value)
            .ToDictionary(g => g.Key, g => g.ToList());

        return groups.Select(group =>
        {
            var groupTxs = txByGroup.TryGetValue(group.Id, out var list) ? list : [];
            return InstallmentAdvancementLogic.SummarizeGroup(group, groupTxs, month);
        }).ToList();
    }

    public InstallmentGroupDetailResult GetGroupDetail(long id, string? referenceMonth = null)
    {
        var group = installmentRepository.FindGroupById(id)
            ?? throw new NotFoundError("Parcelamento não encontrado.");
        var month = ResolveMonth(referenceMonth);
        var transactions = installmentRepository.ListTransactionsByGroup(id);
        var summary = InstallmentAdvancementLogic.SummarizeGroup(group, transactions, month);
        return new InstallmentGroupDetailResult(group, summary, transactions);
    }

    public AdvanceInstallmentsResult AdvanceInstallments(
        long groupId,
        string? targetMonth = null,
        string? strategy = InstallmentAdvancementLogic.StrategyLast,
        int? count = null,
        IReadOnlyList<long>? transactionIds = null,
        bool markAsPaid = true,
        long discountCents = 0)
    {
        var group = installmentRepository.FindGroupById(groupId)
            ?? throw new NotFoundError("Parcelamento não encontrado.");

        var resolvedTargetMonth = ResolveMonth(targetMonth);
        var groupTransactions = installmentRepository.ListTransactionsByGroup(groupId);
        var plan = InstallmentAdvancementLogic.BuildAdvancePlan(
            groupTransactions,
            resolvedTargetMonth,
            strategy,
            count,
            transactionIds,
            discountCents);

        var txById = groupTransactions.ToDictionary(tx => tx.Id);
        var nextStatus = markAsPaid ? "paid" : "pending";

        var updates = plan.Items.Select(item =>
        {
            var existingNotes = txById[item.TransactionId].Notes;
            var advanceNote = item.DiscountCents > 0
                ? $"Adiantada de {item.OriginalCompetenceMonth} para {item.TargetCompetenceMonth} (desconto: {Money.FormatCentsBrl(item.DiscountCents)})"
                : $"Adiantada de {item.OriginalCompetenceMonth} para {item.TargetCompetenceMonth}";
            var notes = string.IsNullOrWhiteSpace(existingNotes)
                ? advanceNote
                : $"{existingNotes} · {advanceNote}";

            return new InstallmentAdvanceUpdate(
                item.TransactionId,
                item.TargetCompetenceMonth,
                nextStatus,
                item.FinalAmountCents,
                notes);
        }).ToList();

        var advancedTransactions = installmentRepository.ApplyAdvancePlan(updates);

        return new AdvanceInstallmentsResult(
            group,
            advancedTransactions,
            plan.TotalOriginalCents,
            plan.TotalDiscountCents,
            plan.TotalFinalCents,
            plan.FreedMonths);
    }

    public InstallmentSuggestionsResult GetAdvanceSuggestions(string? monthParam = null, int reservePercent = 20)
    {
        if (transactionReader is null)
            throw new InvalidOperationException("ITransactionReader é obrigatório para gerar sugestões de adiantamento.");

        var month = ResolveMonth(monthParam);
        var monthTransactions = transactionReader.ListByFilter(new TransactionFilter(month));
        var summary = OverviewLogic.CalculateMonthlySummary(monthTransactions);
        var groups = installmentRepository.ListGroups();
        var allInstallmentTransactions = installmentRepository.ListAllInstallmentTransactions();

        return InstallmentAdvancementLogic.BuildSuggestions(
            month,
            summary,
            groups,
            allInstallmentTransactions,
            reservePercent);
    }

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

    private string ResolveMonth(string? monthParam) =>
        !string.IsNullOrWhiteSpace(monthParam)
            ? Dates.AssertMonthKey(monthParam, "month")
            : (clock ?? SystemClock.Instance).CurrentMonthKey();
}
