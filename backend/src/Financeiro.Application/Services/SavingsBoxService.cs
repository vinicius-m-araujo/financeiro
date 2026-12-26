using Financeiro.Domain;

namespace Financeiro.Application;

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
