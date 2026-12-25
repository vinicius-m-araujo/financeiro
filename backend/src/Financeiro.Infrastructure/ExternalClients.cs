using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Financeiro.Application;
using Microsoft.Data.Sqlite;

namespace Financeiro.Infrastructure;

public sealed class SqliteBackupProvider(string databasePath) : IBackupProvider
{
    public Task BackupToFileAsync(string destinationPath, CancellationToken ct = default)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(destinationPath)!);
        using var source = new SqliteConnection($"Data Source={databasePath};Mode=ReadOnly");
        using var dest = new SqliteConnection($"Data Source={destinationPath}");
        source.Open();
        dest.Open();
        source.BackupDatabase(dest);
        return Task.CompletedTask;
    }
}

public sealed class HttpTelegramBotClient(HttpClient httpClient, string token) : ITelegramBotClient
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    private string Url(string method) => $"https://api.telegram.org/bot{token}/{method}";

    private sealed class TgResponse<T>
    {
        public bool Ok { get; set; }
        public T? Result { get; set; }
        public string? Description { get; set; }
    }

    private sealed class SentMessageResult
    {
        public long MessageId { get; set; }
    }

    private async Task<T?> RequestAsync<T>(string method, object body, CancellationToken ct)
    {
        using var response = await httpClient.PostAsJsonAsync(Url(method), body, JsonOpts, ct);
        var data = await response.Content.ReadFromJsonAsync<TgResponse<T>>(JsonOpts, ct);
        if (!response.IsSuccessStatusCode || data?.Ok != true)
            throw new HttpRequestException($"Telegram API {method} falhou ({(int)response.StatusCode}): {data?.Description ?? "erro desconhecido"}");
        return data.Result;
    }

    public async Task<List<TelegramUpdate>> GetUpdatesAsync(long? offset, int timeoutSec, CancellationToken ct)
    {
        var payload = new Dictionary<string, object>
        {
            ["timeout"] = timeoutSec,
            ["allowed_updates"] = new[] { "message", "callback_query" }
        };
        if (offset.HasValue) payload["offset"] = offset.Value;
        return await RequestAsync<List<TelegramUpdate>>("getUpdates", payload, ct) ?? [];
    }

    public async Task<long> SendMessageAsync(string chatId, string text, TelegramSendOptions? options, CancellationToken ct)
    {
        var payload = new Dictionary<string, object>
        {
            ["chat_id"] = chatId,
            ["text"] = text
        };
        if (options?.ReplyMarkup is not null)
            payload["reply_markup"] = options.ReplyMarkup;
        if (options?.ReplyToMessageId.HasValue == true)
            payload["reply_parameters"] = new { message_id = options.ReplyToMessageId.Value, allow_sending_without_reply = true };

        var result = await RequestAsync<SentMessageResult>("sendMessage", payload, ct);
        return result?.MessageId ?? 0;
    }

    public async Task AnswerCallbackQueryAsync(string callbackQueryId, string? text, CancellationToken ct)
    {
        var payload = new Dictionary<string, object> { ["callback_query_id"] = callbackQueryId };
        if (!string.IsNullOrEmpty(text)) payload["text"] = text;
        await RequestAsync<object>("answerCallbackQuery", payload, ct);
    }

    public async Task EditMessageTextAsync(string chatId, long messageId, string text, TelegramSendOptions? options, CancellationToken ct)
    {
        var payload = new Dictionary<string, object>
        {
            ["chat_id"] = chatId,
            ["message_id"] = messageId,
            ["text"] = text
        };
        if (options?.ReplyMarkup is not null)
            payload["reply_markup"] = options.ReplyMarkup;
        await RequestAsync<object>("editMessageText", payload, ct);
    }
}

public sealed class AppsScriptInboxClient(HttpClient httpClient, string inboxUrl, string secret, TimeSpan? pollInterval = null) : ITelegramUpdateSource
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        PropertyNameCaseInsensitive = true
    };

    private sealed class InboxResponse
    {
        public bool Ok { get; set; }
        public List<TelegramUpdate>? Updates { get; set; }
        public string? Error { get; set; }
    }

    public string Mode => "inbox";
    public TimeSpan? PollInterval { get; } = pollInterval ?? TimeSpan.FromSeconds(5);

    public async Task<List<TelegramUpdate>> FetchUpdatesAsync(long? offset, int timeoutSec, CancellationToken ct)
    {
        var sep = inboxUrl.Contains('?') ? '&' : '?';
        var url = $"{inboxUrl}{sep}secret={Uri.EscapeDataString(secret)}";
        using var response = await httpClient.GetAsync(url, ct);
        response.EnsureSuccessStatusCode();
        var data = await response.Content.ReadFromJsonAsync<InboxResponse>(JsonOpts, ct);
        if (data?.Ok != true)
            throw new HttpRequestException($"Apps Script inbox erro: {data?.Error ?? "desconhecido"}");
        return data.Updates ?? [];
    }

    public async Task AcknowledgeAsync(IReadOnlyList<long> updateIds, CancellationToken ct)
    {
        if (updateIds.Count == 0) return;
        using var response = await httpClient.PostAsJsonAsync(inboxUrl, new { action = "ack", secret, updateIds }, ct);
        response.EnsureSuccessStatusCode();
    }
}
