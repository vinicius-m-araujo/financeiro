using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Api;

internal static class CreditCardEndpoints
{
    public static void MapCreditCardEndpoints(this RouteGroupBuilder apiGroup)
    {
        var creditCardsGroup = apiGroup.MapGroup("/credit-cards");

        creditCardsGroup.MapGet("/", (bool? includeArchived, CreditCardService creditCardService) =>
            Results.Ok(new { items = creditCardService.List(includeArchived == true) }));

        creditCardsGroup.MapPost("/", (CreateCreditCardRequest request, CreditCardService creditCardService) =>
        {
            var createdCard = creditCardService.Create(
                request.Name ?? "",
                request.ClosingDay ?? 0,
                request.DueDay ?? 0,
                request.LimitCents,
                request.Color ?? "#8b5cf6");
            return Results.Json(createdCard, statusCode: 201);
        });

        creditCardsGroup.MapPatch("/{id:long}", (long id, UpdateCreditCardRequest request, CreditCardService creditCardService) =>
        {
            var updatedCard = creditCardService.Update(
                id,
                request.Name,
                request.ClosingDay,
                request.DueDay,
                request.LimitCents.Value,
                request.LimitCents.IsSpecified,
                request.Color,
                request.IsArchived);
            return Results.Ok(updatedCard);
        });

        creditCardsGroup.MapDelete("/{id:long}", (long id, CreditCardService creditCardService) =>
        {
            creditCardService.Delete(id);
            return Results.NoContent();
        });

        creditCardsGroup.MapGet("/{id:long}/invoice", (long id, string? month, CreditCardService creditCardService, IClock clock) =>
        {
            var resolvedMonth = string.IsNullOrWhiteSpace(month) ? clock.CurrentMonthKey() : month;
            return Results.Ok(creditCardService.GetInvoice(id, resolvedMonth));
        });

        creditCardsGroup.MapPost("/{id:long}/invoice/pay", (long id, PayInvoiceRequest? request, CreditCardService creditCardService, IClock clock) =>
        {
            var resolvedMonth = request?.Month ?? clock.CurrentMonthKey();
            return Results.Ok(new { updatedCount = creditCardService.PayInvoice(id, resolvedMonth) });
        });
    }
}
