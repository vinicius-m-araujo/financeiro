using Financeiro.Application;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteDatabaseHealthCheck(FinanceiroDbContext db) : IDatabaseHealthCheck
{
    public bool CanConnect()
    {
        try
        {
            using var cmd = db.Database.GetDbConnection().CreateCommand();
            cmd.CommandText = "SELECT 1";
            db.Database.OpenConnection();
            return Convert.ToInt32(cmd.ExecuteScalar()) == 1;
        }
        catch
        {
            return false;
        }
    }
}
