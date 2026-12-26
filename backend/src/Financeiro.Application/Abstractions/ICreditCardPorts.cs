using Financeiro.Domain;

namespace Financeiro.Application;

public interface ICreditCardReader
{
    List<CreditCardRecord> List(bool includeArchived = false);
    CreditCardRecord? FindById(long id);
}

public interface ICreditCardRepository : ICreditCardReader
{
    CreditCardRecord Create(string name, int closingDay, int dueDay, long? limitCents, string color);
    CreditCardRecord? Update(
        long id,
        string? name,
        int? closingDay,
        int? dueDay,
        long? limitCents,
        bool updateLimit,
        string? color,
        bool? isArchived);
    bool Delete(long id);
}
