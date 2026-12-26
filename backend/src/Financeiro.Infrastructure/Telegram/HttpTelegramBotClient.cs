using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Financeiro.Application;

namespace Financeiro.Infrastructure;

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
