using Financeiro.Domain;

namespace Financeiro.Application;

public interface IAppSettingsReader
{
    string? Get(string key);
    Dictionary<string, string> GetMany(IEnumerable<string> keys);
}

public interface IAppSettingsRepository : IAppSettingsReader
{
    void Set(string key, string value, string updatedAt);
    void SetMany(IReadOnlyDictionary<string, string> values, string updatedAt);
}

public sealed record TelegramBotIdentity(long Id, string FirstName, string? Username);

public sealed record TelegramDetectedChat(
    string ChatId,
    string DisplayName,
    string? Username,
    string? LastMessagePreview);

public interface ITelegramSettingsProbe
{
    Task<TelegramBotIdentity> TestTokenAsync(string token, CancellationToken cancellationToken);
    Task<List<TelegramDetectedChat>> DetectRecentChatsAsync(string token, CancellationToken cancellationToken);
}
