using Financeiro.Infrastructure;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Financeiro.Tests.Integration;

public sealed class DatabaseCompatibilityTests
{
    [Fact]
    public void RealDatabaseCopy_CanBeReadWithoutDataLoss()
    {
        var realDb = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "data", "financeiro.db"));
        if (!File.Exists(realDb)) return;

        var tempDb = Path.Combine(Path.GetTempPath(), $"financeiro-verify-{Guid.NewGuid():N}.db");
        File.Copy(realDb, tempDb, overwrite: true);
        try
        {
            var options = new DbContextOptionsBuilder<FinanceiroDbContext>().UseSqlite($"Data Source={tempDb}").Options;
            using var db = new FinanceiroDbContext(options);
            DatabaseInitializer.Initialize(db);

            Assert.True(db.Categories.Any());
            Assert.True(db.CreditCards.Any(c => c.Name == "Nubank"));
            Assert.True(db.Transactions.Any());
            Assert.True(db.SavingsBoxes.Any(b => b.Name == "Carro"));
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (File.Exists(tempDb)) File.Delete(tempDb);
        }
    }
}
