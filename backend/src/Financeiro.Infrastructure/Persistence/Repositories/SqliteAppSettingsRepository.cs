using Financeiro.Application;

namespace Financeiro.Infrastructure;

public sealed class SqliteAppSettingsRepository(FinanceiroDbContext db) : IAppSettingsRepository
{
    public string? Get(string key) =>
        db.AppSettings.Find(key)?.Value;

    public Dictionary<string, string> GetMany(IEnumerable<string> keys)
    {
        var keyList = keys.Distinct(StringComparer.Ordinal).ToList();
        if (keyList.Count == 0) return new Dictionary<string, string>(StringComparer.Ordinal);

        return db.AppSettings
            .Where(row => keyList.Contains(row.Key))
            .ToDictionary(row => row.Key, row => row.Value, StringComparer.Ordinal);
    }

    public void Set(string key, string value, string updatedAt) =>
        SetMany(new Dictionary<string, string> { [key] = value }, updatedAt);

    public void SetMany(IReadOnlyDictionary<string, string> values, string updatedAt)
    {
        foreach (var (key, value) in values)
        {
            var existing = db.AppSettings.Find(key);
            if (existing is null)
            {
                db.AppSettings.Add(new AppSettingEntity
                {
                    Key = key,
                    Value = value,
                    UpdatedAt = updatedAt
                });
            }
            else
            {
                existing.Value = value;
                existing.UpdatedAt = updatedAt;
            }
        }

        db.SaveChanges();
    }
}
