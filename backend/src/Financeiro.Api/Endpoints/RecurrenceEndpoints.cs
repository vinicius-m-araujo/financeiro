using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Api;

internal static class RecurrenceEndpoints
{
    public static void MapRecurrenceEndpoints(this RouteGroupBuilder apiGroup)
    {
        var recurrencesGroup = apiGroup.MapGroup("/recurrences");

        recurrencesGroup.MapGet("/", (RecurrenceService recurrenceService) =>
            Results.Ok(new { items = recurrenceService.List() }));

        recurrencesGroup.MapPost("/", (CreateRecurrenceRequest request, RecurrenceService recurrenceService) =>
        {
            var createdRule = recurrenceService.Create(
                request.Description ?? "",
                request.Type ?? "expense",
                request.AmountCents ?? 0,
                request.Frequency ?? "monthly",
                request.DayOfMonth ?? 1,
                request.CategoryId,
                request.AccountId,
                request.CreditCardId,
                request.StartMonth ?? "",
                request.EndMonth,
                request.InitialStatus ?? "pending");
            return Results.Json(createdRule, statusCode: 201);
        });

        recurrencesGroup.MapPatch("/{id:long}", (long id, UpdateRecurrenceRequest request, RecurrenceService recurrenceService) =>
        {
            var patch = new RecurringRulePatch(
                Description: request.Description,
                Type: request.Type,
                AmountCents: request.AmountCents,
                Frequency: request.Frequency,
                DayOfMonth: request.DayOfMonth,
                UpdateCategoryId: request.CategoryId.IsSpecified,
                CategoryId: request.CategoryId.Value,
                UpdateAccountId: request.AccountId.IsSpecified,
                AccountId: request.AccountId.Value,
                UpdateCreditCardId: request.CreditCardId.IsSpecified,
                CreditCardId: request.CreditCardId.Value,
                StartMonth: request.StartMonth,
                UpdateEndMonth: request.EndMonth.IsSpecified,
                EndMonth: request.EndMonth.Value,
                IsActive: request.IsActive);
            return Results.Ok(recurrenceService.Update(id, patch));
        });

        recurrencesGroup.MapDelete("/{id:long}", (long id, RecurrenceService recurrenceService) =>
        {
            recurrenceService.Delete(id);
            return Results.NoContent();
        });

        recurrencesGroup.MapPost("/materialize", (MaterializeRecurrenceRequest? request, RecurrenceService recurrenceService, IClock clock) =>
        {
            var resolvedMonth = request?.Month ?? clock.CurrentMonthKey();
            var createdTransactions = recurrenceService.MaterializeMonth(resolvedMonth);
            return Results.Ok(new { month = resolvedMonth, createdCount = createdTransactions.Count, items = createdTransactions });
        });
    }
}
