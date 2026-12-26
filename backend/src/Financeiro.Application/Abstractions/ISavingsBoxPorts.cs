using Financeiro.Domain;

namespace Financeiro.Application;

public interface ISavingsBoxRepository
{
    List<SavingsBoxRecord> List(bool includeArchived = false);
    SavingsBoxRecord? FindById(long id);
    List<SavingsBoxMovementRecord> ListMovements(long boxId);
    SavingsBoxRecord Create(
        string name,
        long targetAmountCents,
        long currentAmountCents,
        string? targetMonth,
        string color,
        string? notes,
        (string Type, long AmountCents, string MovementDate, string? Notes)? initialMovement);
    SavingsBoxRecord? Update(
        long id,
        string? name,
        long? targetAmountCents,
        bool updateTargetMonth,
        string? targetMonth,
        string? color,
        bool updateNotes,
        string? notes,
        bool? isArchived);
    (SavingsBoxRecord Box, SavingsBoxMovementRecord Movement) RecordMovementAtomic(
        long boxId,
        string type,
        long amountCents,
        string movementDate,
        string? notes,
        long nextBalanceCents);
    bool Delete(long id);
}
