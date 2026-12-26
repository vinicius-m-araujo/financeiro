using Financeiro.Domain;
using Financeiro.Infrastructure;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Tests.Integration;

internal sealed class FixedClock(string today) : IClock
{
    public string TodayDateKey() => today;
    public string CurrentMonthKey() => today[..7];
    public string NowIso() => $"{today}T12:00:00.000Z";
}

internal static class SqliteTestFactory
{
    public static FinanceiroDbContext CreateInMemoryDb(out SqliteConnection conn)
    {
        conn = new SqliteConnection("Data Source=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<FinanceiroDbContext>().UseSqlite(conn).Options;
        var db = new FinanceiroDbContext(options);
        DatabaseInitializer.Initialize(db);
        return db;
    }
}
