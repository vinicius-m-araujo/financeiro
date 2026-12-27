using Financeiro.Application;

namespace Financeiro.Api;

internal static class InstallmentEndpoints
{
    public static void MapInstallmentEndpoints(this RouteGroupBuilder apiGroup)
    {
        var installmentsGroup = apiGroup.MapGroup("/installments");

        installmentsGroup.MapGet("/", (string? month, InstallmentService installmentService) =>
            Results.Ok(new
            {
                items = installmentService.ListGroups(),
                summaries = installmentService.ListGroupSummaries(month)
            }));

        installmentsGroup.MapGet("/suggestions", (string? month, int? reservePercent, InstallmentService installmentService) =>
            Results.Ok(installmentService.GetAdvanceSuggestions(month, reservePercent ?? 20)));

        installmentsGroup.MapGet("/{id:long}", (long id, string? month, InstallmentService installmentService) =>
        {
            var detail = installmentService.GetGroupDetail(id, month);
            return Results.Ok(new
            {
                group = detail.Group,
                summary = detail.Summary,
                transactions = detail.Transactions
            });
        });

        installmentsGroup.MapPost("/{id:long}/advance", (long id, AdvanceInstallmentsRequest request, InstallmentService installmentService) =>
        {
            var result = installmentService.AdvanceInstallments(
                id,
                request.TargetMonth,
                request.Strategy,
                request.Count,
                request.TransactionIds,
                request.MarkAsPaid ?? true,
                request.DiscountCents ?? 0);
            return Results.Ok(new
            {
                group = result.Group,
                advancedTransactions = result.AdvancedTransactions,
                totalOriginalCents = result.TotalOriginalCents,
                totalDiscountCents = result.TotalDiscountCents,
                totalFinalCents = result.TotalFinalCents,
                freedMonths = result.FreedMonths
            });
        });

        installmentsGroup.MapPost("/", (CreateInstallmentPurchaseRequest request, InstallmentService installmentService) =>
        {
            var (group, transactions) = installmentService.CreatePurchase(
                request.Description ?? "",
                request.TotalAmountCents ?? 0,
                request.InstallmentCount ?? 1,
                request.PurchaseDate ?? "",
                request.PaidInstallmentsCount ?? 0,
                request.CreditCardId,
                request.AccountId,
                request.CategoryId,
                request.FirstCompetenceMonth,
                "manual",
                request.Notes);
            return Results.Json(new { group, transactions }, statusCode: 201);
        });

        installmentsGroup.MapDelete("/{id:long}", (long id, InstallmentService installmentService) =>
        {
            installmentService.DeleteGroup(id);
            return Results.NoContent();
        });
    }
}
