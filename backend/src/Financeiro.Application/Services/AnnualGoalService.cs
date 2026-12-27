using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class AnnualGoalService(
    IAnnualGoalRepository repository,
    IClock clock)
{
    public (int Year, List<AnnualGoalSummary> Items, int TotalCount, int CompletedCount, int OverallProgressPercent) List(
        int? yearParam = null,
        string? ownerParam = null)
    {
        var year = yearParam is >= 2020 and <= 2100
            ? yearParam.Value
            : DefaultPlanningYear();

        var ownerFilter = string.IsNullOrWhiteSpace(ownerParam) || ownerParam.Equals("all", StringComparison.OrdinalIgnoreCase)
            ? null
            : AnnualGoalLogic.NormalizeOwner(ownerParam);

        var items = repository.ListByYear(year, ownerFilter)
            .Select(AnnualGoalLogic.ToSummary)
            .ToList();

        var completed = items.Count(g => g.IsCompleted);
        var overall = items.Count > 0 ? (int)Math.Round(items.Average(g => g.ProgressPercent)) : 0;

        return (year, items, items.Count, completed, overall);
    }

    public AnnualGoalSummary Create(
        int? yearParam,
        string title,
        string? owner,
        string? category,
        string? goalType,
        double currentValue = 0,
        double targetValue = 1,
        string? unit = null,
        string? targetDate = null,
        string? notes = null,
        double? initialValue = null)
    {
        var trimmedTitle = title.Trim();
        if (string.IsNullOrEmpty(trimmedTitle))
            throw new ValidationError("O título da meta é obrigatório.");

        var year = yearParam is >= 2020 and <= 2100
            ? yearParam.Value
            : DefaultPlanningYear();

        var normalizedOwner = AnnualGoalLogic.NormalizeOwner(owner);
        var normalizedCategory = AnnualGoalLogic.NormalizeCategory(category);
        var normalizedType = AnnualGoalLogic.NormalizeGoalType(goalType);

        double? resolvedInitial = null;
        if (normalizedType == "numeric")
        {
            if (targetValue <= 0) throw new ValidationError("O valor alvo deve ser maior que zero.");
            if (currentValue < 0) throw new ValidationError("O valor atual não pode ser negativo.");
            if (initialValue.HasValue && initialValue.Value < 0) throw new ValidationError("O valor inicial não pode ser negativo.");
            resolvedInitial = initialValue ?? currentValue;
        }
        else
        {
            currentValue = 0;
            targetValue = 1;
        }

        string? sanitizedDate = !string.IsNullOrWhiteSpace(targetDate)
            ? Dates.AssertDateKey(targetDate, "targetDate")
            : null;
        var sanitizedUnit = normalizedType == "numeric" && !string.IsNullOrWhiteSpace(unit) ? unit.Trim() : null;
        var sanitizedNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        var isCompleted = normalizedType == "numeric" &&
            AnnualGoalLogic.IsGoalReached(normalizedType, resolvedInitial, currentValue, targetValue);

        var created = repository.Create(
            year,
            trimmedTitle,
            normalizedOwner,
            normalizedCategory,
            normalizedType,
            currentValue,
            targetValue,
            sanitizedUnit,
            sanitizedDate,
            sanitizedNotes,
            isCompleted,
            resolvedInitial);

        return AnnualGoalLogic.ToSummary(created);
    }

    public AnnualGoalSummary Update(
        long id,
        int? year,
        string? title,
        string? owner,
        string? category,
        double? currentValue,
        double? targetValue,
        bool updateUnit,
        string? unit,
        bool updateTargetDate,
        string? targetDate,
        bool updateNotes,
        string? notes,
        bool? isCompleted,
        bool updateInitialValue = false,
        double? initialValue = null)
    {
        var existing = repository.FindById(id) ?? throw new NotFoundError("Meta anual não encontrada.");
        if (title is not null && string.IsNullOrWhiteSpace(title))
            throw new ValidationError("O título da meta não pode ser vazio.");
        if (year is not null && (year < 2020 || year > 2100))
            throw new ValidationError("Ano inválido.");
        if (targetValue.HasValue && existing.GoalType == "numeric" && targetValue.Value <= 0)
            throw new ValidationError("O valor alvo deve ser maior que zero.");
        if (currentValue.HasValue && currentValue.Value < 0)
            throw new ValidationError("O valor atual não pode ser negativo.");
        if (updateInitialValue && initialValue.HasValue && initialValue.Value < 0)
            throw new ValidationError("O valor inicial não pode ser negativo.");

        var normalizedOwner = owner is not null ? AnnualGoalLogic.NormalizeOwner(owner) : null;
        var normalizedCategory = category is not null ? AnnualGoalLogic.NormalizeCategory(category) : null;
        string? sanitizedDate = updateTargetDate && !string.IsNullOrWhiteSpace(targetDate)
            ? Dates.AssertDateKey(targetDate, "targetDate")
            : null;

        var nextInitial = updateInitialValue ? initialValue : existing.InitialValue;
        var nextCurrent = currentValue ?? existing.CurrentValue;
        var nextTarget = targetValue ?? existing.TargetValue;
        var resolvedCompleted = isCompleted ?? (existing.GoalType == "numeric"
            ? AnnualGoalLogic.IsGoalReached(existing.GoalType, nextInitial, nextCurrent, nextTarget)
            : existing.IsCompleted);

        if (existing.GoalType == "checklist" && isCompleted.HasValue)
            nextCurrent = isCompleted.Value ? 1 : 0;

        var updated = repository.Update(
            id,
            year,
            title?.Trim(),
            normalizedOwner,
            normalizedCategory,
            existing.GoalType == "checklist" && isCompleted.HasValue ? nextCurrent : currentValue,
            targetValue,
            updateUnit,
            string.IsNullOrWhiteSpace(unit) ? null : unit.Trim(),
            updateTargetDate,
            sanitizedDate,
            updateNotes,
            string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            resolvedCompleted,
            updateInitialValue,
            initialValue) ?? throw new NotFoundError("Meta anual não encontrada.");

        return AnnualGoalLogic.ToSummary(updated);
    }

    public (AnnualGoalSummary Goal, AnnualGoalCheckinRecord Checkin) RecordCheckin(
        long goalId,
        double value,
        string? checkinDate = null,
        string? notes = null)
    {
        var existing = repository.FindById(goalId) ?? throw new NotFoundError("Meta anual não encontrada.");
        if (value < 0) throw new ValidationError("O valor do progresso não pode ser negativo.");

        var resolvedDate = !string.IsNullOrWhiteSpace(checkinDate)
            ? Dates.AssertDateKey(checkinDate, "checkinDate")
            : clock.TodayDateKey();

        var isCompleted = AnnualGoalLogic.IsGoalReached(existing.GoalType, existing.InitialValue, value, existing.TargetValue);

        var (updatedGoal, checkin) = repository.RecordCheckinAtomic(
            goalId,
            value,
            resolvedDate,
            string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            isCompleted);

        return (AnnualGoalLogic.ToSummary(updatedGoal), checkin);
    }

    public List<AnnualGoalCheckinRecord> ListCheckins(long goalId)
    {
        if (repository.FindById(goalId) is null) throw new NotFoundError("Meta anual não encontrada.");
        return repository.ListCheckins(goalId);
    }

    public void Delete(long id)
    {
        if (!repository.Delete(id)) throw new NotFoundError("Meta anual não encontrada.");
    }

    private int DefaultPlanningYear()
    {
        var monthKey = clock.CurrentMonthKey();
        var year = int.Parse(monthKey[..4]);
        var month = int.Parse(monthKey.Substring(5, 2));
        return month >= 11 ? year + 1 : year;
    }
}
