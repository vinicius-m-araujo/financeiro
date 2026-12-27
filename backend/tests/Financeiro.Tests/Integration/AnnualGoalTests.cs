using Financeiro.Application;
using Financeiro.Infrastructure;
using Xunit;

namespace Financeiro.Tests.Integration;

public sealed class AnnualGoalTests
{
    [Fact]
    public void AnnualGoals_CreateCheckinAndFilterByOwner_WorksEndToEnd()
    {
        using var db = SqliteTestFactory.CreateInMemoryDb(out var conn);
        using var _ = conn;
        var clock = new FixedClock("2026-12-26");

        var repo = new SqliteAnnualGoalRepository(db);
        var service = new AnnualGoalService(repo, clock);

        // Default year in December 2026 should be 2027
        var weightGoal = service.Create(
            null,
            "Emagrecer 12 kg",
            "vinicius",
            "health",
            "numeric",
            currentValue: 0,
            targetValue: 12,
            unit: "kg");

        Assert.Equal(2027, weightGoal.Year);
        Assert.Equal(0, weightGoal.ProgressPercent);
        Assert.False(weightGoal.IsCompleted);

        var travelGoal = service.Create(
            2027,
            "Viagem em casal",
            "couple",
            "travel",
            "checklist");

        // Record checkin
        var (afterCheckin, checkin) = service.RecordCheckin(weightGoal.Id, 6, "2027-03-01", "Metade da meta!");
        Assert.Equal(6, afterCheckin.CurrentValue);
        Assert.Equal(50, afterCheckin.ProgressPercent);
        Assert.False(afterCheckin.IsCompleted);
        Assert.Equal("Metade da meta!", checkin.Notes);

        // Complete checklist goal
        var completedTravel = service.Update(
            travelGoal.Id,
            null, null, null, null, null, null,
            false, null, false, null, false, null,
            isCompleted: true);
        Assert.True(completedTravel.IsCompleted);
        Assert.Equal(100, completedTravel.ProgressPercent);

        // Filter by owner
        var coupleOnly = service.List(2027, "couple");
        Assert.Single(coupleOnly.Items);
        Assert.Equal("Viagem em casal", coupleOnly.Items[0].Title);

        // Overall list
        var all = service.List(2027, "all");
        Assert.Equal(2, all.TotalCount);
        Assert.Equal(1, all.CompletedCount);
        Assert.Equal(75, all.OverallProgressPercent);
    }

    [Fact]
    public void AnnualGoals_DecreasingGoal_TracksProgressAndCompletionCorrectly()
    {
        using var db = SqliteTestFactory.CreateInMemoryDb(out var conn);
        using var _ = conn;
        var clock = new FixedClock("2026-12-26");

        var repo = new SqliteAnnualGoalRepository(db);
        var service = new AnnualGoalService(repo, clock);

        var goal = service.Create(
            2027,
            "Emagrecer 8 kgs",
            "vinicius",
            "health",
            "numeric",
            currentValue: 75,
            targetValue: 68,
            unit: "kg",
            initialValue: 76);

        Assert.False(goal.IsCompleted);
        Assert.Equal(12, goal.ProgressPercent);

        var (mid, _) = service.RecordCheckin(goal.Id, 72, "2027-03-01", "Metade");
        Assert.False(mid.IsCompleted);
        Assert.Equal(50, mid.ProgressPercent);

        var (done, _) = service.RecordCheckin(goal.Id, 68, "2027-06-01", "Bateu a meta!");
        Assert.True(done.IsCompleted);
        Assert.Equal(100, done.ProgressPercent);
    }
}
