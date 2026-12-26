using Financeiro.Application;
using Financeiro.Domain;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class CreditCardEndpoints
{
    public static void MapCreditCardEndpoints(this RouteGroupBuilder api)
    {
        var cards = api.MapGroup("/credit-cards");
        cards.MapGet("/", (HttpRequest req, CreditCardService s) =>
            Results.Ok(new { items = s.List(req.Query["includeArchived"] == "true") }));
        cards.MapPost("/", async (HttpRequest req, CreditCardService s) =>
        {
            var b = await ReadJsonAsync(req);
            var created = s.Create(
                GetStr(b, "name") ?? "",
                GetInt(b, "closingDay") ?? 0,
                GetInt(b, "dueDay") ?? 0,
                GetLong(b, "limitCents"),
                GetStr(b, "color") ?? "#8b5cf6");
            return Results.Json(created, statusCode: 201);
        });
        cards.MapPatch("/{id:long}", async (long id, HttpRequest req, CreditCardService s) =>
        {
            var b = await ReadJsonAsync(req);
            return Results.Ok(s.Update(
                id,
                GetStr(b, "name"),
                GetInt(b, "closingDay"),
                GetInt(b, "dueDay"),
                GetLong(b, "limitCents"),
                b.TryGetProperty("limitCents", out _),
                GetStr(b, "color"),
                GetBool(b, "isArchived")));
        });
        cards.MapDelete("/{id:long}", (long id, CreditCardService s) => { s.Delete(id); return Results.NoContent(); });
        cards.MapGet("/{id:long}/invoice", (long id, HttpRequest req, CreditCardService s, IClock clock) =>
            Results.Ok(s.GetInvoice(id, req.Query["month"].FirstOrDefault() ?? clock.CurrentMonthKey())));
        cards.MapPost("/{id:long}/invoice/pay", async (long id, HttpRequest req, CreditCardService s, IClock clock) =>
        {
            var b = await ReadJsonAsync(req);
            var month = GetStr(b, "month") ?? clock.CurrentMonthKey();
            return Results.Ok(new { updatedCount = s.PayInvoice(id, month) });
        });
    }
}
