using Financeiro.Domain;

namespace Financeiro.Application;

public interface IAccountReader
{
    List<AccountRecord> List(bool includeArchived = false);
    AccountRecord? FindById(long id);
}

public interface IAccountRepository : IAccountReader
{
    AccountRecord Create(string name, string type, string color);
    AccountRecord? Update(long id, string? name, string? type, string? color, bool? isArchived);
    bool Delete(long id);
}
