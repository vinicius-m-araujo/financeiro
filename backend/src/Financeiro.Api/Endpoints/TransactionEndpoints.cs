using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Api;

internal static class TransactionEndpoints
{
    public static void MapTransactionEndpoints(this RouteGroupBuilder apiGroup)
    {
        var transactionsGroup = apiGroup.MapGroup("/transactions");

        transactionsGroup.MapGet("/", (
            string? month,
            string? type,
            string? status,
            long? categoryId,
            long? accountId,
            long? creditCardId,
            TransactionService transactionService,
            IClock clock) =>
        {
            var resolvedMonth = string.IsNullOrWhiteSpace(month) ? clock.CurrentMonthKey() : month;
            var filter = new TransactionFilter(
                resolvedMonth,
                type,
                status,
                categoryId is > 0 ? categoryId : null,
                accountId is > 0 ? accountId : null,
                creditCardId is > 0 ? creditCardId : null);
            var items = transactionService.List(filter);
            return Results.Ok(new { month = resolvedMonth, items });
        });

        transactionsGroup.MapPost("/", (CreateTransactionRequest request, TransactionService transactionService) =>
        {
            var createdTransaction = transactionService.Create(
                request.Description ?? "",
                request.Type ?? "expense",
                request.AmountCents ?? 0,
                request.TransactionDate ?? "",
                request.Status ?? "paid",
                request.CompetenceMonth,
                request.CategoryId,
                request.AccountId,
                request.CreditCardId,
                "manual",
                request.Notes);
            return Results.Json(createdTransaction, statusCode: 201);
        });

        transactionsGroup.MapPatch("/{id:long}", (long id, UpdateTransactionRequest request, TransactionService transactionService) =>
        {
            var patch = new UpdateTransactionData(
                Description: request.Description,
                Type: request.Type,
                AmountCents: request.AmountCents,
                TransactionDate: request.TransactionDate,
                CompetenceMonth: request.CompetenceMonth,
                Status: request.Status,
                UpdateCategoryId: request.CategoryId.IsSpecified,
                CategoryId: request.CategoryId.Value,
                UpdateAccountId: request.AccountId.IsSpecified,
                AccountId: request.AccountId.Value,
                UpdateCreditCardId: request.CreditCardId.IsSpecified,
                CreditCardId: request.CreditCardId.Value,
                UpdateNotes: request.Notes.IsSpecified,
                Notes: request.Notes.Value);
            return Results.Ok(transactionService.Update(id, patch, request.ApplyToFuture ?? true));
        });

        transactionsGroup.MapPatch("/{id:long}/status", (long id, UpdateTransactionStatusRequest request, TransactionService transactionService) =>
            Results.Ok(transactionService.UpdateStatus(id, request.Status ?? "paid")));

        transactionsGroup.MapDelete("/{id:long}", (long id, TransactionService transactionService) =>
        {
            transactionService.Delete(id);
            return Results.NoContent();
        });
    }
}
