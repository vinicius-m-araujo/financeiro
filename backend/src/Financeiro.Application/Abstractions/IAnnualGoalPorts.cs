using Financeiro.Domain;

namespace Financeiro.Application;

public interface IAnnualGoalRepository
{
    List<AnnualGoalRecord> ListByYear(int year, string? owner = null);
    AnnualGoalRecord? FindById(long id);
    AnnualGoalRecord Create(
        int year,
        string title,
        string owner,
        string category,
        string goalType,
        double currentValue,
        double targetValue,
        string? unit,
        string? targetDate,
        string? notes,
        bool isCompleted,
        double? initialValue = null);
    AnnualGoalRecord? Update(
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
        double? initialValue = null);
    (AnnualGoalRecord Goal, AnnualGoalCheckinRecord Checkin) RecordCheckinAtomic(
        long goalId,
        double value,
        string checkinDate,
        string? notes,
        bool isCompleted);
    List<AnnualGoalCheckinRecord> ListCheckins(long goalId);
    bool Delete(long id);
}
