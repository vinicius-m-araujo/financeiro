using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteAnnualGoalRepository(FinanceiroDbContext dbContext) : IAnnualGoalRepository
{
    private static AnnualGoalRecord MapGoal(AnnualGoalEntity entity) => new(
        entity.Id,
        entity.Year,
        entity.Title,
        entity.Owner,
        entity.Category,
        entity.GoalType,
        entity.CurrentValue,
        entity.TargetValue,
        entity.Unit,
        entity.TargetDate,
        entity.Notes,
        entity.IsCompleted == 1,
        entity.CreatedAt,
        entity.InitialValue);

    private static AnnualGoalCheckinRecord MapCheckin(AnnualGoalCheckinEntity entity) => new(
        entity.Id,
        entity.GoalId,
        entity.Value,
        entity.CheckinDate,
        entity.Notes,
        entity.CreatedAt);

    public List<AnnualGoalRecord> ListByYear(int year, string? owner = null)
    {
        var query = dbContext.AnnualGoals.AsNoTracking().Where(g => g.Year == year);
        if (!string.IsNullOrEmpty(owner))
            query = query.Where(g => g.Owner == owner);

        return query
            .OrderBy(g => g.IsCompleted)
            .ThenBy(g => g.Category)
            .ThenByDescending(g => g.Id)
            .ToList()
            .Select(MapGoal)
            .ToList();
    }

    public AnnualGoalRecord? FindById(long id)
    {
        var entity = dbContext.AnnualGoals.AsNoTracking().FirstOrDefault(g => g.Id == id);
        return entity is null ? null : MapGoal(entity);
    }

    public AnnualGoalRecord Create(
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
        double? initialValue = null)
    {
        var entity = new AnnualGoalEntity
        {
            Year = year,
            Title = title,
            Owner = owner,
            Category = category,
            GoalType = goalType,
            CurrentValue = currentValue,
            TargetValue = targetValue,
            InitialValue = initialValue,
            Unit = unit,
            TargetDate = targetDate,
            Notes = notes,
            IsCompleted = isCompleted ? 1 : 0,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        dbContext.AnnualGoals.Add(entity);
        dbContext.SaveChanges();
        return MapGoal(entity);
    }

    public AnnualGoalRecord? Update(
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
        var entity = dbContext.AnnualGoals.FirstOrDefault(g => g.Id == id);
        if (entity is null) return null;

        if (year.HasValue) entity.Year = year.Value;
        if (title is not null) entity.Title = title;
        if (owner is not null) entity.Owner = owner;
        if (category is not null) entity.Category = category;
        if (currentValue.HasValue) entity.CurrentValue = currentValue.Value;
        if (targetValue.HasValue) entity.TargetValue = targetValue.Value;
        if (updateInitialValue) entity.InitialValue = initialValue;
        if (updateUnit) entity.Unit = unit;
        if (updateTargetDate) entity.TargetDate = targetDate;
        if (updateNotes) entity.Notes = notes;
        if (isCompleted.HasValue) entity.IsCompleted = isCompleted.Value ? 1 : 0;

        dbContext.SaveChanges();
        return MapGoal(entity);
    }

    public (AnnualGoalRecord Goal, AnnualGoalCheckinRecord Checkin) RecordCheckinAtomic(
        long goalId,
        double value,
        string checkinDate,
        string? notes,
        bool isCompleted)
    {
        using var dbTransaction = dbContext.Database.BeginTransaction();
        var goalEntity = dbContext.AnnualGoals.First(g => g.Id == goalId);
        goalEntity.CurrentValue = value;
        goalEntity.IsCompleted = isCompleted ? 1 : 0;

        var checkinEntity = new AnnualGoalCheckinEntity
        {
            GoalId = goalId,
            Value = value,
            CheckinDate = checkinDate,
            Notes = notes,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        dbContext.AnnualGoalCheckins.Add(checkinEntity);
        dbContext.SaveChanges();
        dbTransaction.Commit();

        return (MapGoal(goalEntity), MapCheckin(checkinEntity));
    }

    public List<AnnualGoalCheckinRecord> ListCheckins(long goalId) =>
        dbContext.AnnualGoalCheckins.AsNoTracking()
            .Where(c => c.GoalId == goalId)
            .OrderByDescending(c => c.CheckinDate)
            .ThenByDescending(c => c.Id)
            .ToList()
            .Select(MapCheckin)
            .ToList();

    public bool Delete(long id)
    {
        var entity = dbContext.AnnualGoals.FirstOrDefault(g => g.Id == id);
        if (entity is null) return false;
        dbContext.AnnualGoals.Remove(entity);
        dbContext.SaveChanges();
        return true;
    }
}
