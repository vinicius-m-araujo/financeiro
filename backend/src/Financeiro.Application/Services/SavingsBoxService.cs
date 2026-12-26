using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class SavingsBoxService(
    ISavingsBoxRepository savingsBoxRepository,
    IClock clock,
    TransactionService? transactionService = null,
    RecurrenceService? recurrenceService = null)
{
    public (List<SavingsBoxSummary> Items, long TotalSavedCents, long TotalTargetCents) List(bool includeArchived = false)
    {
        var currentMonth = clock.CurrentMonthKey();
        var items = savingsBoxRepository
            .List(includeArchived)
            .Select(savingsBox => SavingsBoxLogic.CalculateSummary(savingsBox, currentMonth))
            .ToList();
        return (items, items.Sum(savingsBox => savingsBox.CurrentAmountCents), items.Sum(savingsBox => savingsBox.TargetAmountCents));
    }

    public List<SavingsBoxMovementRecord> ListMovements(long boxId)
    {
        if (savingsBoxRepository.FindById(boxId) is null) throw new NotFoundError("Caixinha não encontrada.");
        return savingsBoxRepository.ListMovements(boxId);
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
        var trimmedName = name.Trim();
        if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome da caixinha é obrigatório.");
        Money.AssertPositiveCents(targetAmountCents, "targetAmountCents");
        if (initialAmountCents < 0) throw new ValidationError("O valor inicial não pode ser negativo.");
        if (monthlyContributionCents.HasValue) Money.AssertPositiveCents(monthlyContributionCents.Value, "monthlyContributionCents");

        var currentMonth = clock.CurrentMonthKey();
        string? resolvedTargetMonth = !string.IsNullOrWhiteSpace(targetMonth)
            ? Dates.AssertMonthKey(targetMonth, "targetMonth")
            : null;

        var remainingAmountCents = Math.Max(0, targetAmountCents - initialAmountCents);
        if (resolvedTargetMonth is null && monthlyContributionCents.HasValue && remainingAmountCents > 0)
        {
            var monthsNeeded = (int)Math.Ceiling((double)remainingAmountCents / monthlyContributionCents.Value);
            resolvedTargetMonth = Dates.AddMonths(currentMonth, Math.Max(0, monthsNeeded - 1));
        }

        var initialMovement = initialAmountCents > 0
            ? ("deposit", initialAmountCents, clock.TodayDateKey(), "Saldo inicial da caixinha")
            : ((string Type, long AmountCents, string MovementDate, string? Notes)?)null;

        var createdBox = savingsBoxRepository.Create(
            trimmedName,
            targetAmountCents,
            initialAmountCents,
            resolvedTargetMonth,
            string.IsNullOrWhiteSpace(color) ? "#15803d" : color.Trim(),
            string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            initialMovement);

        if (createRecurringExpense && monthlyContributionCents.HasValue && recurrenceService is not null)
        {
            var dayOfMonth = int.Parse(clock.TodayDateKey().Substring(8, 2));
            recurrenceService.Create(
                $"Aporte meta: {trimmedName}",
                "expense",
                monthlyContributionCents.Value,
                "monthly",
                dayOfMonth,
                null,
                null,
                null,
                currentMonth,
                resolvedTargetMonth,
                "pending");
        }

        return SavingsBoxLogic.CalculateSummary(createdBox, currentMonth);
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
        var existingBox = savingsBoxRepository.FindById(id) ?? throw new NotFoundError("Caixinha não encontrada.");
        if (name is not null && string.IsNullOrWhiteSpace(name)) throw new ValidationError("O nome da caixinha não pode ser vazio.");
        if (targetAmountCents.HasValue) Money.AssertPositiveCents(targetAmountCents.Value, "targetAmountCents");
        if (updateTargetMonth && !string.IsNullOrEmpty(targetMonth)) Dates.AssertMonthKey(targetMonth, "targetMonth");

        var nextColor = color is not null ? (string.IsNullOrWhiteSpace(color) ? existingBox.Color : color.Trim()) : null;
        var updatedBox = savingsBoxRepository.Update(
            id,
            name?.Trim(),
            targetAmountCents,
            updateTargetMonth,
            string.IsNullOrWhiteSpace(targetMonth) ? null : targetMonth,
            nextColor,
            updateNotes,
            string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            isArchived) ?? throw new NotFoundError("Caixinha não encontrada.");

        return SavingsBoxLogic.CalculateSummary(updatedBox, clock.CurrentMonthKey());
    }

    public (SavingsBoxSummary Box, SavingsBoxMovementRecord Movement) RecordMovement(
        long boxId,
        string type,
        long amountCents,
        string? movementDate = null,
        string? notes = null,
        bool createTransaction = false)
    {
        var existingBox = savingsBoxRepository.FindById(boxId) ?? throw new NotFoundError("Caixinha não encontrada.");
        Money.AssertPositiveCents(amountCents, "amountCents");
        var resolvedDate = !string.IsNullOrWhiteSpace(movementDate)
            ? Dates.AssertDateKey(movementDate, "movementDate")
            : clock.TodayDateKey();

        long nextBalanceCents;
        if (type == "deposit")
        {
            nextBalanceCents = existingBox.CurrentAmountCents + amountCents;
        }
        else
        {
            if (existingBox.CurrentAmountCents < amountCents)
                throw new ValidationError("Saldo insuficiente na caixinha para este resgate.");
            nextBalanceCents = existingBox.CurrentAmountCents - amountCents;
        }

        var (updatedBox, movement) = savingsBoxRepository.RecordMovementAtomic(
            boxId,
            type,
            amountCents,
            resolvedDate,
            string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            nextBalanceCents);

        if (createTransaction && transactionService is not null)
        {
            var isDeposit = type == "deposit";
            transactionService.Create(
                isDeposit ? $"Aporte caixinha: {existingBox.Name}" : $"Resgate caixinha: {existingBox.Name}",
                isDeposit ? "expense" : "income",
                amountCents,
                resolvedDate,
                "paid",
                notes: notes);
        }

        return (SavingsBoxLogic.CalculateSummary(updatedBox, clock.CurrentMonthKey()), movement);
    }

    public void Delete(long id)
    {
        if (!savingsBoxRepository.Delete(id)) throw new NotFoundError("Caixinha não encontrada.");
    }
}
