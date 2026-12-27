using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Infrastructure;

public sealed class HttpTelegramSettingsProbe : ITelegramSettingsProbe
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    private sealed class TgResponse<T>
    {
        public bool Ok { get; set; }
        public T? Result { get; set; }
        public string? Description { get; set; }
    }

    private sealed class TgBotUser
    {
        public long Id { get; set; }
        public string FirstName { get; set; } = "";
        public string? Username { get; set; }
    }

    private sealed class TgUpdateItem
    {
        public long UpdateId { get; set; }
        public TgMessageItem? Message { get; set; }
        public TgCallbackItem? CallbackQuery { get; set; }
    }

    private sealed class TgCallbackItem
    {
        public TgMessageItem? Message { get; set; }
    }

    private sealed class TgMessageItem
    {
        public TgChatItem? Chat { get; set; }
        public string? Text { get; set; }
    }

    private sealed class TgChatItem
    {
        public long Id { get; set; }
        public string? FirstName { get; set; }
        public string? LastName { get; set; }
        public string? Title { get; set; }
        public string? Username { get; set; }
    }

    public async Task<TelegramBotIdentity> TestTokenAsync(string token, CancellationToken cancellationToken)
    {
        using var httpClient = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        var data = await SendAsync<TgBotUser>(httpClient, token, "getMe", new { }, cancellationToken);
        if (data is null)
            throw new ValidationError("Não foi possível validar o token no Telegram.");
        return new TelegramBotIdentity(data.Id, data.FirstName, data.Username);
    }

    public async Task<List<TelegramDetectedChat>> DetectRecentChatsAsync(string token, CancellationToken cancellationToken)
    {
        using var httpClient = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        var updates = await SendAsync<List<TgUpdateItem>>(
            httpClient,
            token,
            "getUpdates",
            new { timeout = 0, limit = 50, allowed_updates = new[] { "message", "callback_query" } },
            cancellationToken) ?? [];

        var byChatId = new Dictionary<string, TelegramDetectedChat>(StringComparer.Ordinal);
        foreach (var update in updates.OrderByDescending(item => item.UpdateId))
        {
            var message = update.Message ?? update.CallbackQuery?.Message;
            var chat = message?.Chat;
            if (chat is null) continue;

            var chatId = chat.Id.ToString();
            if (byChatId.ContainsKey(chatId)) continue;

            var fullName = string.Join(" ", new[] { chat.FirstName, chat.LastName }.Where(part => !string.IsNullOrWhiteSpace(part))).Trim();
            var displayName = !string.IsNullOrWhiteSpace(fullName)
                ? fullName
                : !string.IsNullOrWhiteSpace(chat.Title)
                    ? chat.Title!
                    : !string.IsNullOrWhiteSpace(chat.Username)
                        ? $"@{chat.Username}"
                        : $"Chat {chatId}";

            var preview = string.IsNullOrWhiteSpace(message?.Text) ? null : message!.Text!.Trim();
            if (preview is { Length: > 60 }) preview = $"{preview[..60]}...";

            byChatId[chatId] = new TelegramDetectedChat(chatId, displayName, chat.Username, preview);
        }

        return byChatId.Values.ToList();
    }

    private static async Task<T?> SendAsync<T>(HttpClient httpClient, string token, string method, object body, CancellationToken cancellationToken)
    {
        try
        {
            using var response = await httpClient.PostAsJsonAsync($"https://api.telegram.org/bot{token}/{method}", body, JsonOpts, cancellationToken);
            var data = await response.Content.ReadFromJsonAsync<TgResponse<T>>(JsonOpts, cancellationToken);
            if (!response.IsSuccessStatusCode || data?.Ok != true)
                throw new ValidationError($"Telegram retornou erro em {method}: {data?.Description ?? $"HTTP {(int)response.StatusCode}"}");
            return data.Result;
        }
        catch (ValidationError)
        {
            throw;
        }
        catch (Exception exception)
        {
            throw new ValidationError($"Falha ao conectar ao Telegram: {exception.Message}");
        }
    }
}
