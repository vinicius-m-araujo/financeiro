using System.Text.Json;
using Microsoft.Extensions.Primitives;

namespace Financeiro.Api;

internal static class JsonRequestHelper
{
    public static async Task<JsonElement> ReadJsonAsync(HttpRequest request)
    {
        if (request.ContentLength is 0) return JsonDocument.Parse("{}").RootElement.Clone();
        try
        {
            using var document = await JsonDocument.ParseAsync(request.Body);
            return document.RootElement.Clone();
        }
        catch
        {
            return JsonDocument.Parse("{}").RootElement.Clone();
        }
    }

    public static string? GetString(JsonElement json, string propertyName) =>
        json.ValueKind == JsonValueKind.Object && json.TryGetProperty(propertyName, out var property) && property.ValueKind == JsonValueKind.String
            ? property.GetString()
            : null;

    public static long? GetInt64(JsonElement json, string propertyName) =>
        json.ValueKind == JsonValueKind.Object && json.TryGetProperty(propertyName, out var property) && property.ValueKind == JsonValueKind.Number && property.TryGetInt64(out var number)
            ? number
            : null;

    public static int? GetInt32(JsonElement json, string propertyName) =>
        json.ValueKind == JsonValueKind.Object && json.TryGetProperty(propertyName, out var property) && property.ValueKind == JsonValueKind.Number && property.TryGetInt32(out var number)
            ? number
            : null;

    public static bool? GetBoolean(JsonElement json, string propertyName) =>
        json.ValueKind == JsonValueKind.Object && json.TryGetProperty(propertyName, out var property) && property.ValueKind is JsonValueKind.True or JsonValueKind.False
            ? property.GetBoolean()
            : null;

    public static long? ParseQueryInt64(StringValues queryValues) =>
        long.TryParse(queryValues.FirstOrDefault(), out var number) && number > 0 ? number : null;
}
