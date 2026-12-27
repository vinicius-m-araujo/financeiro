namespace Financeiro.Domain;

public static class AnnualGoalLogic
{
    public static readonly HashSet<string> ValidOwners = ["couple", "vinicius", "luiza"];
    public static readonly HashSet<string> ValidCategories = ["health", "finance", "travel", "home", "study", "couple", "personal"];
    public static readonly HashSet<string> ValidGoalTypes = ["numeric", "checklist"];

    public static string NormalizeOwner(string? owner)
    {
        var value = string.IsNullOrWhiteSpace(owner) ? "couple" : owner.Trim().ToLowerInvariant();
        if (!ValidOwners.Contains(value))
            throw new ValidationError("Responsável inválido. Use: couple, vinicius ou luiza.");
        return value;
    }

    public static string NormalizeCategory(string? category)
    {
        var value = string.IsNullOrWhiteSpace(category) ? "personal" : category.Trim().ToLowerInvariant();
        if (!ValidCategories.Contains(value))
            throw new ValidationError("Categoria de meta inválida.");
        return value;
    }

    public static string NormalizeGoalType(string? goalType)
    {
        var value = string.IsNullOrWhiteSpace(goalType) ? "numeric" : goalType.Trim().ToLowerInvariant();
        if (!ValidGoalTypes.Contains(value))
            throw new ValidationError("Tipo de meta inválido. Use: numeric ou checklist.");
        return value;
    }

    public static bool IsDecreasing(double? initialValue, double targetValue) =>
        initialValue.HasValue && targetValue < initialValue.Value;

    public static bool IsGoalReached(string goalType, double? initialValue, double currentValue, double targetValue)
    {
        if (goalType == "checklist") return currentValue > 0;
        if (IsDecreasing(initialValue, targetValue)) return currentValue <= targetValue;
        return currentValue >= targetValue;
    }

    public static AnnualGoalSummary ToSummary(AnnualGoalRecord goal)
    {
        int progress;
        if (goal.IsCompleted)
        {
            progress = 100;
        }
        else if (goal.GoalType == "checklist")
        {
            progress = 0;
        }
        else if (IsDecreasing(goal.InitialValue, goal.TargetValue))
        {
            var start = goal.InitialValue!.Value;
            var totalToLose = start - goal.TargetValue;
            var lost = start - goal.CurrentValue;
            progress = totalToLose > 0
                ? (int)Math.Clamp(Math.Round((lost / totalToLose) * 100), 0, 100)
                : 0;
        }
        else if (goal.TargetValue <= 0)
        {
            progress = 0;
        }
        else
        {
            progress = (int)Math.Clamp(Math.Round((goal.CurrentValue / goal.TargetValue) * 100), 0, 100);
        }

        return new AnnualGoalSummary(
            goal.Id,
            goal.Year,
            goal.Title,
            goal.Owner,
            goal.Category,
            goal.GoalType,
            goal.CurrentValue,
            goal.TargetValue,
            goal.Unit,
            goal.TargetDate,
            goal.Notes,
            goal.IsCompleted,
            goal.CreatedAt,
            progress,
            goal.InitialValue);
    }
}
