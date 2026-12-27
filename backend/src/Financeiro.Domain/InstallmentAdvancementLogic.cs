namespace Financeiro.Domain;

public sealed record InstallmentAdvancePlanItem(
    long TransactionId,
    int InstallmentNumber,
    string OriginalCompetenceMonth,
    string TargetCompetenceMonth,
    long OriginalAmountCents,
    long DiscountCents,
    long FinalAmountCents);

public sealed record InstallmentAdvancePlan(
    IReadOnlyList<InstallmentAdvancePlanItem> Items,
    long TotalOriginalCents,
    long TotalDiscountCents,
    long TotalFinalCents,
    IReadOnlyList<string> FreedMonths);

public sealed record InstallmentGroupSummary(
    InstallmentGroupRecord Group,
    int PaidCount,
    int PendingCount,
    int FuturePendingCount,
    long RemainingAmountCents,
    string? NextPendingMonth,
    string? LastPendingMonth);

public sealed record InstallmentAdvanceSuggestion(
    long GroupId,
    string Description,
    long? CreditCardId,
    int SuggestedCount,
    int TotalRemainingCount,
    bool ClosesPurchase,
    IReadOnlyList<long> TransactionIds,
    IReadOnlyList<string> FreedMonths,
    long TotalCostCents,
    long RemainingSafeBalanceCents,
    string Reason);

public sealed record InstallmentSuggestionsResult(
    string Month,
    long RealizedIncomeCents,
    long CommittedExpenseCents,
    long SafeAvailableCents,
    int ReservePercent,
    long ReserveCents,
    long UsableSurplusCents,
    IReadOnlyList<InstallmentAdvanceSuggestion> Suggestions);

public static class InstallmentAdvancementLogic
{
    public const string StrategyLast = "last";
    public const string StrategyNext = "next";

    public static string NormalizeStrategy(string? strategy)
    {
        if (string.IsNullOrWhiteSpace(strategy)) return StrategyLast;
        var normalized = strategy.Trim().ToLowerInvariant();
        return normalized is StrategyLast or StrategyNext
            ? normalized
            : throw new ValidationError("A estratégia de adiantamento deve ser \"last\" (últimas) ou \"next\" (próximas).");
    }

    public static InstallmentAdvancePlan BuildAdvancePlan(
        IReadOnlyList<TransactionRecord> groupTransactions,
        string targetMonth,
        string? strategy = StrategyLast,
        int? count = null,
        IReadOnlyList<long>? transactionIds = null,
        long discountCents = 0)
    {
        var validatedTargetMonth = Dates.AssertMonthKey(targetMonth, "targetMonth");
        var normalizedStrategy = NormalizeStrategy(strategy);

        if (discountCents < 0)
            throw new ValidationError("O desconto não pode ser negativo.");

        var pending = groupTransactions
            .Where(tx => tx.Status == "pending")
            .ToList();

        if (pending.Count == 0)
            throw new ValidationError("Este parcelamento não possui parcelas pendentes para adiantar.");

        List<TransactionRecord> selected;
        if (transactionIds is { Count: > 0 })
        {
            var requestedSet = new HashSet<long>(transactionIds);
            selected = pending
                .Where(tx => requestedSet.Contains(tx.Id))
                .OrderBy(tx => tx.InstallmentNumber ?? 0)
                .ThenBy(tx => tx.CompetenceMonth)
                .ToList();

            if (selected.Count != requestedSet.Count)
                throw new ValidationError("Uma ou mais parcelas selecionadas não existem ou já estão pagas.");
        }
        else
        {
            var effectiveCount = count ?? 1;
            if (effectiveCount < 1)
                throw new ValidationError("Informe pelo menos 1 parcela para adiantar.");

            var futurePending = pending
                .Where(tx => Dates.CompareMonths(tx.CompetenceMonth, validatedTargetMonth) > 0)
                .ToList();

            var pool = futurePending.Count > 0 ? futurePending : pending;
            if (effectiveCount > pool.Count)
                throw new ValidationError($"Há apenas {pool.Count} parcela(s) disponível(is) para adiantar.");

            selected = normalizedStrategy == StrategyLast
                ? pool
                    .OrderByDescending(tx => tx.CompetenceMonth)
                    .ThenByDescending(tx => tx.InstallmentNumber ?? 0)
                    .Take(effectiveCount)
                    .OrderBy(tx => tx.InstallmentNumber ?? 0)
                    .ThenBy(tx => tx.CompetenceMonth)
                    .ToList()
                : pool
                    .OrderBy(tx => tx.CompetenceMonth)
                    .ThenBy(tx => tx.InstallmentNumber ?? 0)
                    .Take(effectiveCount)
                    .ToList();
        }

        var totalOriginal = selected.Sum(tx => tx.AmountCents);
        if (discountCents >= totalOriginal)
            throw new ValidationError("O desconto deve ser menor que o valor total das parcelas adiantadas.");

        var distributedDiscounts = DistributeCentsProportionally(selected.Select(tx => tx.AmountCents).ToList(), discountCents);
        var items = new List<InstallmentAdvancePlanItem>(selected.Count);
        for (var i = 0; i < selected.Count; i++)
        {
            var tx = selected[i];
            var itemDiscount = distributedDiscounts[i];
            var finalAmount = tx.AmountCents - itemDiscount;
            if (finalAmount <= 0)
                throw new ValidationError("O desconto aplicado deixaria uma parcela com valor zero ou negativo.");

            items.Add(new InstallmentAdvancePlanItem(
                tx.Id,
                tx.InstallmentNumber ?? (i + 1),
                tx.CompetenceMonth,
                validatedTargetMonth,
                tx.AmountCents,
                itemDiscount,
                finalAmount));
        }

        var freedMonths = selected
            .Select(tx => tx.CompetenceMonth)
            .Distinct()
            .OrderBy(m => m)
            .ToList();

        return new InstallmentAdvancePlan(
            items,
            totalOriginal,
            discountCents,
            totalOriginal - discountCents,
            freedMonths);
    }

    public static InstallmentGroupSummary SummarizeGroup(
        InstallmentGroupRecord group,
        IReadOnlyList<TransactionRecord> groupTransactions,
        string referenceMonth)
    {
        var validatedMonth = Dates.AssertMonthKey(referenceMonth, "month");
        var paidCount = 0;
        var pendingList = new List<TransactionRecord>();
        var futurePendingCount = 0;
        long remainingCents = 0;

        foreach (var tx in groupTransactions)
        {
            if (tx.Status == "paid")
            {
                paidCount++;
            }
            else
            {
                pendingList.Add(tx);
                remainingCents += tx.AmountCents;
                if (Dates.CompareMonths(tx.CompetenceMonth, validatedMonth) > 0)
                    futurePendingCount++;
            }
        }

        var nextPendingMonth = pendingList.Count > 0
            ? pendingList.Min(tx => tx.CompetenceMonth)
            : null;
        var lastPendingMonth = pendingList.Count > 0
            ? pendingList.Max(tx => tx.CompetenceMonth)
            : null;

        return new InstallmentGroupSummary(
            group,
            paidCount,
            pendingList.Count,
            futurePendingCount,
            remainingCents,
            nextPendingMonth,
            lastPendingMonth);
    }

    public static InstallmentSuggestionsResult BuildSuggestions(
        string month,
        MonthlySummary monthlySummary,
        IReadOnlyList<InstallmentGroupRecord> groups,
        IReadOnlyList<TransactionRecord> allInstallmentTransactions,
        int reservePercent = 20,
        int maxSuggestions = 5)
    {
        var validatedMonth = Dates.AssertMonthKey(month, "month");
        var clampedReservePercent = Math.Clamp(reservePercent, 0, 80);

        var safeAvailable = Math.Max(0, monthlySummary.RealizedIncomeCents - monthlySummary.ProjectedExpenseCents);
        var reserveCents = safeAvailable * clampedReservePercent / 100;
        var usableSurplus = safeAvailable - reserveCents;

        if (usableSurplus <= 0 || groups.Count == 0)
        {
            return new InstallmentSuggestionsResult(
                validatedMonth,
                monthlySummary.RealizedIncomeCents,
                monthlySummary.ProjectedExpenseCents,
                safeAvailable,
                clampedReservePercent,
                reserveCents,
                usableSurplus,
                []);
        }

        var txByGroup = allInstallmentTransactions
            .Where(tx => tx.InstallmentGroupId.HasValue)
            .GroupBy(tx => tx.InstallmentGroupId!.Value)
            .ToDictionary(g => g.Key, g => g.ToList());

        var suggestions = new List<InstallmentAdvanceSuggestion>();

        foreach (var group in groups)
        {
            if (!txByGroup.TryGetValue(group.Id, out var groupTxs)) continue;

            var allPending = groupTxs
                .Where(tx => tx.Status == "pending")
                .ToList();

            var futurePending = allPending
                .Where(tx => Dates.CompareMonths(tx.CompetenceMonth, validatedMonth) > 0)
                .OrderByDescending(tx => tx.CompetenceMonth)
                .ThenByDescending(tx => tx.InstallmentNumber ?? 0)
                .ToList();

            if (futurePending.Count == 0) continue;

            var chosen = new List<TransactionRecord>();
            long cost = 0;
            foreach (var tx in futurePending)
            {
                if (cost + tx.AmountCents <= usableSurplus)
                {
                    chosen.Add(tx);
                    cost += tx.AmountCents;
                }
                else
                {
                    break;
                }
            }

            if (chosen.Count == 0) continue;

            var closesPurchase = chosen.Count == allPending.Count;
            var remainingSafe = safeAvailable - cost;
            var freedMonths = chosen
                .Select(tx => tx.CompetenceMonth)
                .Distinct()
                .OrderBy(m => m)
                .ToList();

            var reason = closesPurchase
                ? $"Com {Money.FormatCentsBrl(safeAvailable)} livres do que já entrou, dá para quitar {group.Description} ({chosen.Count} parcela(s) por {Money.FormatCentsBrl(cost)}) e ainda manter {Money.FormatCentsBrl(remainingSafe)} de folga."
                : chosen.Count == 1
                    ? $"Com {Money.FormatCentsBrl(safeAvailable)} livres do que já entrou, que tal adiantar 1 parcela de {group.Description} ({Money.FormatCentsBrl(cost)}) e manter {Money.FormatCentsBrl(remainingSafe)} de folga?"
                    : $"Com {Money.FormatCentsBrl(safeAvailable)} livres do que já entrou, dá para adiantar {chosen.Count} parcelas de {group.Description} ({Money.FormatCentsBrl(cost)}) e manter {Money.FormatCentsBrl(remainingSafe)} de folga.";

            suggestions.Add(new InstallmentAdvanceSuggestion(
                group.Id,
                group.Description,
                group.CreditCardId,
                chosen.Count,
                allPending.Count,
                closesPurchase,
                chosen.Select(tx => tx.Id).ToList(),
                freedMonths,
                cost,
                remainingSafe,
                reason));
        }

        var ordered = suggestions
            .OrderByDescending(s => s.ClosesPurchase)
            .ThenByDescending(s => s.TotalCostCents)
            .ThenBy(s => s.TotalRemainingCount)
            .Take(Math.Max(1, maxSuggestions))
            .ToList();

        return new InstallmentSuggestionsResult(
            validatedMonth,
            monthlySummary.RealizedIncomeCents,
            monthlySummary.ProjectedExpenseCents,
            safeAvailable,
            clampedReservePercent,
            reserveCents,
            usableSurplus,
            ordered);
    }

    private static List<long> DistributeCentsProportionally(IReadOnlyList<long> weights, long totalDiscountCents)
    {
        if (totalDiscountCents <= 0 || weights.Count == 0)
            return weights.Select(_ => 0L).ToList();

        var totalWeight = weights.Sum();
        var shares = new long[weights.Count];
        long distributed = 0;

        for (var i = 0; i < weights.Count; i++)
        {
            var share = totalDiscountCents * weights[i] / totalWeight;
            shares[i] = share;
            distributed += share;
        }

        var remainder = totalDiscountCents - distributed;
        var index = 0;
        while (remainder > 0)
        {
            if (shares[index] + 1 < weights[index])
            {
                shares[index]++;
                remainder--;
            }
            index = (index + 1) % shares.Length;
        }

        return shares.ToList();
    }
}
