using Financeiro.Domain;

namespace Financeiro.Application;

public interface ICategoryReader
{
    List<CategoryRecord> List();
    CategoryRecord? FindById(long id);
    int Count();
}

public interface ICategoryRepository : ICategoryReader
{
    CategoryRecord Create(string name, string type, string color, bool isDefault = false);
    CategoryRecord? Update(long id, string? name, string? type, string? color);
    bool Delete(long id);
}
