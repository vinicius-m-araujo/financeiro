using System.Net.Http.Json;
using System.Text.Json;
using Financeiro.Application;

namespace Financeiro.Infrastructure;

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
