using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteSavingsBoxRepository(FinanceiroDbContext db) : ISavingsBoxRepository
{
    private static SavingsBoxRecord Map(SavingsBoxEntity e) =>
        new(e.Id, e.Name, e.TargetAmountCents, e.CurrentAmountCents, e.TargetMonth, e.Color, e.Notes, e.IsArchived != 0, e.CreatedAt);

    private static SavingsBoxMovementRecord MapMov(SavingsBoxMovementEntity e) =>
        new(e.Id, e.BoxId, e.Type, e.AmountCents, e.MovementDate, e.Notes, e.CreatedAt);

    public List<SavingsBoxRecord> List(bool includeArchived = false)
    {
        var q = db.SavingsBoxes.AsNoTracking();
        if (!includeArchived) q = q.Where(b => b.IsArchived == 0);
        return q.OrderBy(b => b.Name).ToList().Select(Map).ToList();
    }

    public SavingsBoxRecord? FindById(long id)
    {
        var e = db.SavingsBoxes.AsNoTracking().FirstOrDefault(b => b.Id == id);
        return e is null ? null : Map(e);
    }

    public List<SavingsBoxMovementRecord> ListMovements(long boxId) =>
        db.SavingsBoxMovements.AsNoTracking()
            .Where(m => m.BoxId == boxId)
            .OrderByDescending(m => m.MovementDate).ThenByDescending(m => m.Id)
            .ToList().Select(MapMov).ToList();

    public SavingsBoxRecord Create(string name, long targetAmountCents, long currentAmountCents, string? targetMonth, string color, string? notes, (string Type, long AmountCents, string MovementDate, string? Notes)? initialMovement)
    {
        using var tx = db.Database.BeginTransaction();
        var now = DateTimeOffset.UtcNow.ToString("O");
        var e = new SavingsBoxEntity
        {
            Name = name,
            TargetAmountCents = targetAmountCents,
            CurrentAmountCents = currentAmountCents,
            TargetMonth = targetMonth,
            Color = color,
            Notes = notes,
            CreatedAt = now
        };
        db.SavingsBoxes.Add(e);
        db.SaveChanges();

        if (initialMovement.HasValue)
        {
            db.SavingsBoxMovements.Add(new SavingsBoxMovementEntity
            {
                BoxId = e.Id,
                Type = initialMovement.Value.Type,
                AmountCents = initialMovement.Value.AmountCents,
                MovementDate = initialMovement.Value.MovementDate,
                Notes = initialMovement.Value.Notes,
                CreatedAt = now
            });
            db.SaveChanges();
        }
        tx.Commit();
        return Map(e);
    }

    public SavingsBoxRecord? Update(long id, string? name, long? targetAmountCents, bool updateTargetMonth, string? targetMonth, string? color, bool updateNotes, string? notes, bool? isArchived)
    {
        var e = db.SavingsBoxes.FirstOrDefault(b => b.Id == id);
        if (e is null) return null;
        if (name is not null) e.Name = name;
        if (targetAmountCents.HasValue) e.TargetAmountCents = targetAmountCents.Value;
        if (updateTargetMonth) e.TargetMonth = targetMonth;
        if (color is not null) e.Color = color;
        if (updateNotes) e.Notes = notes;
        if (isArchived.HasValue) e.IsArchived = isArchived.Value ? 1 : 0;
        db.SaveChanges();
        return Map(e);
    }

    public (SavingsBoxRecord Box, SavingsBoxMovementRecord Movement) RecordMovementAtomic(long boxId, string type, long amountCents, string movementDate, string? notes, long nextBalanceCents)
    {
        using var tx = db.Database.BeginTransaction();
        var box = db.SavingsBoxes.First(b => b.Id == boxId);
        box.CurrentAmountCents = nextBalanceCents;
        var mov = new SavingsBoxMovementEntity
        {
            BoxId = boxId,
            Type = type,
            AmountCents = amountCents,
            MovementDate = movementDate,
            Notes = notes,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        db.SavingsBoxMovements.Add(mov);
        db.SaveChanges();
        tx.Commit();
        return (Map(box), MapMov(mov));
    }

    public bool Delete(long id)
    {
        var e = db.SavingsBoxes.FirstOrDefault(b => b.Id == id);
        if (e is null) return false;
        db.SavingsBoxes.Remove(e);
        db.SaveChanges();
        return true;
    }
}
