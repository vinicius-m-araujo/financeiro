using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteSavingsBoxRepository(FinanceiroDbContext dbContext) : ISavingsBoxRepository
{
    private static SavingsBoxRecord MapBox(SavingsBoxEntity entity) =>
        new(entity.Id, entity.Name, entity.TargetAmountCents, entity.CurrentAmountCents, entity.TargetMonth, entity.Color, entity.Notes, entity.IsArchived != 0, entity.CreatedAt);

    private static SavingsBoxMovementRecord MapMovement(SavingsBoxMovementEntity entity) =>
        new(entity.Id, entity.BoxId, entity.Type, entity.AmountCents, entity.MovementDate, entity.Notes, entity.CreatedAt);

    public List<SavingsBoxRecord> List(bool includeArchived = false)
    {
        var query = dbContext.SavingsBoxes.AsNoTracking();
        if (!includeArchived) query = query.Where(box => box.IsArchived == 0);
        return query.OrderBy(box => box.Name).ToList().Select(MapBox).ToList();
    }

    public SavingsBoxRecord? FindById(long id)
    {
        var entity = dbContext.SavingsBoxes.AsNoTracking().FirstOrDefault(box => box.Id == id);
        return entity is null ? null : MapBox(entity);
    }

    public List<SavingsBoxMovementRecord> ListMovements(long boxId) =>
        dbContext.SavingsBoxMovements.AsNoTracking()
            .Where(movement => movement.BoxId == boxId)
            .OrderByDescending(movement => movement.MovementDate)
            .ThenByDescending(movement => movement.Id)
            .ToList()
            .Select(MapMovement)
            .ToList();

    public SavingsBoxRecord Create(
        string name,
        long targetAmountCents,
        long currentAmountCents,
        string? targetMonth,
        string color,
        string? notes,
        (string Type, long AmountCents, string MovementDate, string? Notes)? initialMovement)
    {
        using var dbTransaction = dbContext.Database.BeginTransaction();
        var createdAt = DateTimeOffset.UtcNow.ToString("O");
        var boxEntity = new SavingsBoxEntity
        {
            Name = name,
            TargetAmountCents = targetAmountCents,
            CurrentAmountCents = currentAmountCents,
            TargetMonth = targetMonth,
            Color = color,
            Notes = notes,
            CreatedAt = createdAt
        };
        dbContext.SavingsBoxes.Add(boxEntity);
        dbContext.SaveChanges();

        if (initialMovement.HasValue)
        {
            dbContext.SavingsBoxMovements.Add(new SavingsBoxMovementEntity
            {
                BoxId = boxEntity.Id,
                Type = initialMovement.Value.Type,
                AmountCents = initialMovement.Value.AmountCents,
                MovementDate = initialMovement.Value.MovementDate,
                Notes = initialMovement.Value.Notes,
                CreatedAt = createdAt
            });
            dbContext.SaveChanges();
        }
        dbTransaction.Commit();
        return MapBox(boxEntity);
    }

    public SavingsBoxRecord? Update(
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
        var boxEntity = dbContext.SavingsBoxes.FirstOrDefault(box => box.Id == id);
        if (boxEntity is null) return null;
        if (name is not null) boxEntity.Name = name;
        if (targetAmountCents.HasValue) boxEntity.TargetAmountCents = targetAmountCents.Value;
        if (updateTargetMonth) boxEntity.TargetMonth = targetMonth;
        if (color is not null) boxEntity.Color = color;
        if (updateNotes) boxEntity.Notes = notes;
        if (isArchived.HasValue) boxEntity.IsArchived = isArchived.Value ? 1 : 0;
        dbContext.SaveChanges();
        return MapBox(boxEntity);
    }

    public (SavingsBoxRecord Box, SavingsBoxMovementRecord Movement) RecordMovementAtomic(
        long boxId,
        string type,
        long amountCents,
        string movementDate,
        string? notes,
        long nextBalanceCents)
    {
        using var dbTransaction = dbContext.Database.BeginTransaction();
        var boxEntity = dbContext.SavingsBoxes.First(box => box.Id == boxId);
        boxEntity.CurrentAmountCents = nextBalanceCents;
        var movementEntity = new SavingsBoxMovementEntity
        {
            BoxId = boxId,
            Type = type,
            AmountCents = amountCents,
            MovementDate = movementDate,
            Notes = notes,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        };
        dbContext.SavingsBoxMovements.Add(movementEntity);
        dbContext.SaveChanges();
        dbTransaction.Commit();
        return (MapBox(boxEntity), MapMovement(movementEntity));
    }

    public bool Delete(long id)
    {
        var boxEntity = dbContext.SavingsBoxes.FirstOrDefault(box => box.Id == id);
        if (boxEntity is null) return false;
        dbContext.SavingsBoxes.Remove(boxEntity);
        dbContext.SaveChanges();
        return true;
    }
}
