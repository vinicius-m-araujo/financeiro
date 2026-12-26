using Financeiro.Application;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteDatabaseHealthCheck(FinanceiroDbContext dbContext) : IDatabaseHealthCheck
{
    public bool CanConnect()
    {
        try
        {
            using var command = dbContext.Database.GetDbConnection().CreateCommand();
            command.CommandText = "SELECT 1";
            dbContext.Database.OpenConnection();
            return Convert.ToInt32(command.ExecuteScalar()) == 1;
        }
        catch
        {
            return false;
        }
    }
}
