using Financeiro.Application;
using Financeiro.Domain;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class TransactionEndpoints
{
    public static void MapTransactionEndpoints(this RouteGroupBuilder apiGroup)
    {
        var transactionsGroup = apiGroup.MapGroup("/transactions");

        transactionsGroup.MapGet("/", (HttpRequest request, TransactionService transactionService, IClock clock) =>
        {
            var month = request.Query["month"].FirstOrDefault() ?? clock.CurrentMonthKey();
            var filter = new TransactionFilter(
                month,
                request.Query["type"].FirstOrDefault(),
                request.Query["status"].FirstOrDefault(),
                ParseQueryInt64(request.Query["categoryId"]),
                ParseQueryInt64(request.Query["accountId"]),
                ParseQueryInt64(request.Query["creditCardId"]));
            var items = transactionService.List(filter);
            return Results.Ok(new { month, items });
        });

        transactionsGroup.MapPost("/", async (HttpRequest request, TransactionService transactionService) =>
        {
            var body = await ReadJsonAsync(request);
            var createdTransaction = transactionService.Create(
                GetString(body, "description") ?? "",
                GetString(body, "type") ?? "expense",
                GetInt64(body, "amountCents") ?? 0,
                GetString(body, "transactionDate") ?? "",
                GetString(body, "status") ?? "paid",
                GetString(body, "competenceMonth"),
                GetInt64(body, "categoryId"),
                GetInt64(body, "accountId"),
                GetInt64(body, "creditCardId"),
                "manual",
                GetString(body, "notes"));
            return Results.Json(createdTransaction, statusCode: 201);
        });

        transactionsGroup.MapPatch("/{id:long}", async (long id, HttpRequest request, TransactionService transactionService) =>
        {
            var body = await ReadJsonAsync(request);
            var patch = new UpdateTransactionData(
                Description: GetString(body, "description"),
                Type: GetString(body, "type"),
                AmountCents: GetInt64(body, "amountCents"),
                TransactionDate: GetString(body, "transactionDate"),
                CompetenceMonth: GetString(body, "competenceMonth"),
                Status: GetString(body, "status"),
                UpdateCategoryId: body.TryGetProperty("categoryId", out _),
                CategoryId: GetInt64(body, "categoryId"),
                UpdateAccountId: body.TryGetProperty("accountId", out _),
                AccountId: GetInt64(body, "accountId"),
                UpdateCreditCardId: body.TryGetProperty("creditCardId", out _),
                CreditCardId: GetInt64(body, "creditCardId"),
                UpdateNotes: body.TryGetProperty("notes", out _),
                Notes: GetString(body, "notes"));
            var applyToFuture = GetBoolean(body, "applyToFuture") ?? true;
            return Results.Ok(transactionService.Update(id, patch, applyToFuture));
        });

        transactionsGroup.MapPatch("/{id:long}/status", async (long id, HttpRequest request, TransactionService transactionService) =>
        {
            var body = await ReadJsonAsync(request);
            var status = GetString(body, "status") ?? "paid";
            return Results.Ok(transactionService.UpdateStatus(id, status));
        });

        transactionsGroup.MapDelete("/{id:long}", (long id, TransactionService transactionService) =>
        {
            transactionService.Delete(id);
            return Results.NoContent();
        });
    }
}
