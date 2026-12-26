using Financeiro.Application;
using Financeiro.Domain;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class CreditCardEndpoints
{
    public static void MapCreditCardEndpoints(this RouteGroupBuilder apiGroup)
    {
        var creditCardsGroup = apiGroup.MapGroup("/credit-cards");

        creditCardsGroup.MapGet("/", (HttpRequest request, CreditCardService creditCardService) =>
        {
            var includeArchived = request.Query["includeArchived"] == "true";
            return Results.Ok(new { items = creditCardService.List(includeArchived) });
        });

        creditCardsGroup.MapPost("/", async (HttpRequest request, CreditCardService creditCardService) =>
        {
            var body = await ReadJsonAsync(request);
            var createdCard = creditCardService.Create(
                GetString(body, "name") ?? "",
                GetInt32(body, "closingDay") ?? 0,
                GetInt32(body, "dueDay") ?? 0,
                GetInt64(body, "limitCents"),
                GetString(body, "color") ?? "#8b5cf6");
            return Results.Json(createdCard, statusCode: 201);
        });

        creditCardsGroup.MapPatch("/{id:long}", async (long id, HttpRequest request, CreditCardService creditCardService) =>
        {
            var body = await ReadJsonAsync(request);
            var updatedCard = creditCardService.Update(
                id,
                GetString(body, "name"),
                GetInt32(body, "closingDay"),
                GetInt32(body, "dueDay"),
                GetInt64(body, "limitCents"),
                body.TryGetProperty("limitCents", out _),
                GetString(body, "color"),
                GetBoolean(body, "isArchived"));
            return Results.Ok(updatedCard);
        });

        creditCardsGroup.MapDelete("/{id:long}", (long id, CreditCardService creditCardService) =>
        {
            creditCardService.Delete(id);
            return Results.NoContent();
        });

        creditCardsGroup.MapGet("/{id:long}/invoice", (long id, HttpRequest request, CreditCardService creditCardService, IClock clock) =>
        {
            var month = request.Query["month"].FirstOrDefault() ?? clock.CurrentMonthKey();
            return Results.Ok(creditCardService.GetInvoice(id, month));
        });

        creditCardsGroup.MapPost("/{id:long}/invoice/pay", async (long id, HttpRequest request, CreditCardService creditCardService, IClock clock) =>
        {
            var body = await ReadJsonAsync(request);
            var month = GetString(body, "month") ?? clock.CurrentMonthKey();
            return Results.Ok(new { updatedCount = creditCardService.PayInvoice(id, month) });
        });
    }
}
