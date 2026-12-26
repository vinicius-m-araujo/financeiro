using Financeiro.Application;
using Financeiro.Domain;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class TransactionEndpoints
{
    public static void MapTransactionEndpoints(this RouteGroupBuilder api)
    {
        var txs = api.MapGroup("/transactions");
        txs.MapGet("/", (HttpRequest req, TransactionService s, IClock clock) =>
        {
            var month = req.Query["month"].FirstOrDefault() ?? clock.CurrentMonthKey();
            var items = s.List(new TransactionFilter(
                month,
                req.Query["type"].FirstOrDefault(),
                req.Query["status"].FirstOrDefault(),
                ParseQueryLong(req.Query["categoryId"]),
                ParseQueryLong(req.Query["accountId"]),
                ParseQueryLong(req.Query["creditCardId"])));
            return Results.Ok(new { month, items });
        });
        txs.MapPost("/", async (HttpRequest req, TransactionService s) =>
        {
            var b = await ReadJsonAsync(req);
            var created = s.Create(
                GetStr(b, "description") ?? "",
                GetStr(b, "type") ?? "expense",
                GetLong(b, "amountCents") ?? 0,
                GetStr(b, "transactionDate") ?? "",
                GetStr(b, "status") ?? "paid",
                GetStr(b, "competenceMonth"),
                GetLong(b, "categoryId"),
                GetLong(b, "accountId"),
                GetLong(b, "creditCardId"),
                "manual",
                GetStr(b, "notes"));
            return Results.Json(created, statusCode: 201);
        });
        txs.MapPatch("/{id:long}", async (long id, HttpRequest req, TransactionService s) =>
        {
            var b = await ReadJsonAsync(req);
            var patch = new UpdateTransactionData(
                Description: GetStr(b, "description"),
                Type: GetStr(b, "type"),
                AmountCents: GetLong(b, "amountCents"),
                TransactionDate: GetStr(b, "transactionDate"),
                CompetenceMonth: GetStr(b, "competenceMonth"),
                Status: GetStr(b, "status"),
                UpdateCategoryId: b.TryGetProperty("categoryId", out _),
                CategoryId: GetLong(b, "categoryId"),
                UpdateAccountId: b.TryGetProperty("accountId", out _),
                AccountId: GetLong(b, "accountId"),
                UpdateCreditCardId: b.TryGetProperty("creditCardId", out _),
                CreditCardId: GetLong(b, "creditCardId"),
                UpdateNotes: b.TryGetProperty("notes", out _),
                Notes: GetStr(b, "notes"));
            return Results.Ok(s.Update(id, patch, GetBool(b, "applyToFuture") ?? true));
        });
        txs.MapPatch("/{id:long}/status", async (long id, HttpRequest req, TransactionService s) =>
        {
            var b = await ReadJsonAsync(req);
            return Results.Ok(s.UpdateStatus(id, GetStr(b, "status") ?? "paid"));
        });
        txs.MapDelete("/{id:long}", (long id, TransactionService s) => { s.Delete(id); return Results.NoContent(); });
    }
}
