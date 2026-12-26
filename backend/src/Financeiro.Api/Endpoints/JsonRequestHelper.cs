using System.Text.Json;
using Microsoft.Extensions.Primitives;

namespace Financeiro.Api;

internal static class JsonRequestHelper
{
    public static async Task<JsonElement> ReadJsonAsync(HttpRequest req)
    {
        if (req.ContentLength is 0) return JsonDocument.Parse("{}").RootElement.Clone();
        try
        {
            using var doc = await JsonDocument.ParseAsync(req.Body);
            return doc.RootElement.Clone();
        }
        catch
        {
            return JsonDocument.Parse("{}").RootElement.Clone();
        }
    }

    public static string? GetStr(JsonElement el, string prop) =>
        el.ValueKind == JsonValueKind.Object && el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.String
            ? v.GetString()
            : null;

    public static long? GetLong(JsonElement el, string prop) =>
        el.ValueKind == JsonValueKind.Object && el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt64(out var n)
            ? n
            : null;

    public static int? GetInt(JsonElement el, string prop) =>
        el.ValueKind == JsonValueKind.Object && el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n)
            ? n
            : null;

    public static bool? GetBool(JsonElement el, string prop) =>
        el.ValueKind == JsonValueKind.Object && el.TryGetProperty(prop, out var v) && v.ValueKind is JsonValueKind.True or JsonValueKind.False
            ? v.GetBoolean()
            : null;

    public static long? ParseQueryLong(StringValues values) =>
        long.TryParse(values.FirstOrDefault(), out var n) && n > 0 ? n : null;
}
