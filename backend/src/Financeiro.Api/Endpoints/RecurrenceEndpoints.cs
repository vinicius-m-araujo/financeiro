using Financeiro.Application;
using Financeiro.Domain;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class RecurrenceEndpoints
{
    public static void MapRecurrenceEndpoints(this RouteGroupBuilder apiGroup)
    {
        var recurrencesGroup = apiGroup.MapGroup("/recurrences");

        recurrencesGroup.MapGet("/", (RecurrenceService recurrenceService) =>
            Results.Ok(new { items = recurrenceService.List() }));

        recurrencesGroup.MapPost("/", async (HttpRequest request, RecurrenceService recurrenceService) =>
        {
            var body = await ReadJsonAsync(request);
            var createdRule = recurrenceService.Create(
                GetString(body, "description") ?? "",
                GetString(body, "type") ?? "expense",
                GetInt64(body, "amountCents") ?? 0,
                GetString(body, "frequency") ?? "monthly",
                GetInt32(body, "dayOfMonth") ?? 1,
                GetInt64(body, "categoryId"),
                GetInt64(body, "accountId"),
                GetInt64(body, "creditCardId"),
                GetString(body, "startMonth") ?? "",
                GetString(body, "endMonth"),
                GetString(body, "initialStatus") ?? "pending");
            return Results.Json(createdRule, statusCode: 201);
        });

        recurrencesGroup.MapPatch("/{id:long}", async (long id, HttpRequest request, RecurrenceService recurrenceService) =>
        {
            var body = await ReadJsonAsync(request);
            var patch = new RecurringRulePatch(
                Description: GetString(body, "description"),
                Type: GetString(body, "type"),
                AmountCents: GetInt64(body, "amountCents"),
                Frequency: GetString(body, "frequency"),
                DayOfMonth: GetInt32(body, "dayOfMonth"),
                UpdateCategoryId: body.TryGetProperty("categoryId", out _),
                CategoryId: GetInt64(body, "categoryId"),
                UpdateAccountId: body.TryGetProperty("accountId", out _),
                AccountId: GetInt64(body, "accountId"),
                UpdateCreditCardId: body.TryGetProperty("creditCardId", out _),
                CreditCardId: GetInt64(body, "creditCardId"),
                StartMonth: GetString(body, "startMonth"),
                UpdateEndMonth: body.TryGetProperty("endMonth", out _),
                EndMonth: GetString(body, "endMonth"),
                IsActive: GetBoolean(body, "isActive"));
            return Results.Ok(recurrenceService.Update(id, patch));
        });

        recurrencesGroup.MapDelete("/{id:long}", (long id, RecurrenceService recurrenceService) =>
        {
            recurrenceService.Delete(id);
            return Results.NoContent();
        });

        recurrencesGroup.MapPost("/materialize", async (HttpRequest request, RecurrenceService recurrenceService, IClock clock) =>
        {
            var body = await ReadJsonAsync(request);
            var month = GetString(body, "month") ?? clock.CurrentMonthKey();
            var createdTransactions = recurrenceService.MaterializeMonth(month);
            return Results.Ok(new { month, createdCount = createdTransactions.Count, items = createdTransactions });
        });
    }
}
