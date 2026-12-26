using Financeiro.Application;
using Financeiro.Domain;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class RecurrenceEndpoints
{
    public static void MapRecurrenceEndpoints(this RouteGroupBuilder api)
    {
        var rec = api.MapGroup("/recurrences");
        rec.MapGet("/", (RecurrenceService s) => Results.Ok(new { items = s.List() }));
        rec.MapPost("/", async (HttpRequest req, RecurrenceService s) =>
        {
            var b = await ReadJsonAsync(req);
            var created = s.Create(
                GetStr(b, "description") ?? "",
                GetStr(b, "type") ?? "expense",
                GetLong(b, "amountCents") ?? 0,
                GetStr(b, "frequency") ?? "monthly",
                GetInt(b, "dayOfMonth") ?? 1,
                GetLong(b, "categoryId"),
                GetLong(b, "accountId"),
                GetLong(b, "creditCardId"),
                GetStr(b, "startMonth") ?? "",
                GetStr(b, "endMonth"),
                GetStr(b, "initialStatus") ?? "pending");
            return Results.Json(created, statusCode: 201);
        });
        rec.MapPatch("/{id:long}", async (long id, HttpRequest req, RecurrenceService s) =>
        {
            var b = await ReadJsonAsync(req);
            return Results.Ok(s.Update(id, new RecurringRulePatch(
                Description: GetStr(b, "description"),
                Type: GetStr(b, "type"),
                AmountCents: GetLong(b, "amountCents"),
                Frequency: GetStr(b, "frequency"),
                DayOfMonth: GetInt(b, "dayOfMonth"),
                UpdateCategoryId: b.TryGetProperty("categoryId", out _),
                CategoryId: GetLong(b, "categoryId"),
                UpdateAccountId: b.TryGetProperty("accountId", out _),
                AccountId: GetLong(b, "accountId"),
                UpdateCreditCardId: b.TryGetProperty("creditCardId", out _),
                CreditCardId: GetLong(b, "creditCardId"),
                StartMonth: GetStr(b, "startMonth"),
                UpdateEndMonth: b.TryGetProperty("endMonth", out _),
                EndMonth: GetStr(b, "endMonth"),
                IsActive: GetBool(b, "isActive"))));
        });
        rec.MapDelete("/{id:long}", (long id, RecurrenceService s) => { s.Delete(id); return Results.NoContent(); });
        rec.MapPost("/materialize", async (HttpRequest req, RecurrenceService s, IClock clock) =>
        {
            var b = await ReadJsonAsync(req);
            var month = GetStr(b, "month") ?? clock.CurrentMonthKey();
            var created = s.MaterializeMonth(month);
            return Results.Ok(new { month, createdCount = created.Count, items = created });
        });
    }
}
