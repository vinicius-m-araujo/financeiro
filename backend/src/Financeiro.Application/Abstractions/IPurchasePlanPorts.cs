using Financeiro.Domain;

namespace Financeiro.Application;

public interface IPurchasePlanRepository
{
    List<PurchasePlanRecord> List();
    PurchasePlanRecord? FindById(long id);
    PurchasePlanRecord Create(
        string name,
        long estimatedAmountCents,
        int installmentCount,
        long? creditCardId,
        long? categoryId,
        string plannedStartMonth,
        string priority,
        bool isSimulated,
        string? notes);
    PurchasePlanRecord? Update(
        long id,
        string? name,
        long? estimatedAmountCents,
        int? installmentCount,
        bool updateCard,
        long? creditCardId,
        bool updateCategory,
        long? categoryId,
        string? plannedStartMonth,
        string? priority,
        bool? isSimulated,
        string? status,
        bool updateNotes,
        string? notes);
    bool Delete(long id);
}
