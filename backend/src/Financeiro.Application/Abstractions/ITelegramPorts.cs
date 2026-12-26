namespace Financeiro.Application;

public interface ITelegramStateRepository
{
    long? GetLastUpdateId();
    void SetLastUpdateId(long updateId);
    bool IsMessageProcessed(string chatId, long messageId);
    void MarkMessageProcessed(string chatId, long messageId, long updateId);
}

public sealed record TelegramInlineButton(string Text, string CallbackData);

public sealed record TelegramInlineKeyboard(List<List<TelegramInlineButton>> InlineKeyboard);

public sealed record TelegramChat(long Id);

public sealed record TelegramMessage(long MessageId, TelegramChat Chat, long? Date, string? Text);

public sealed record TelegramCallbackQuery(string Id, string? Data, TelegramMessage? Message);

public sealed record TelegramUpdate(long UpdateId, TelegramMessage? Message, TelegramCallbackQuery? CallbackQuery);

public sealed record TelegramSendOptions(TelegramInlineKeyboard? ReplyMarkup = null, long? ReplyToMessageId = null);

public interface ITelegramBotClient
{
    Task<List<TelegramUpdate>> GetUpdatesAsync(long? offset, int timeoutSec, CancellationToken ct);
    Task<long> SendMessageAsync(string chatId, string text, TelegramSendOptions? options, CancellationToken ct);
    Task AnswerCallbackQueryAsync(string callbackQueryId, string? text, CancellationToken ct);
    Task EditMessageTextAsync(string chatId, long messageId, string text, TelegramSendOptions? options, CancellationToken ct);
}

public interface ITelegramUpdateSource
{
    string Mode { get; }
    TimeSpan? PollInterval { get; }
    Task<List<TelegramUpdate>> FetchUpdatesAsync(long? offset, int timeoutSec, CancellationToken ct);
    Task AcknowledgeAsync(IReadOnlyList<long> updateIds, CancellationToken ct) => Task.CompletedTask;
}
