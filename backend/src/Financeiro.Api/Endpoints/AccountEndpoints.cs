using Financeiro.Application;

namespace Financeiro.Api;

internal static class AccountEndpoints
{
    public static void MapAccountEndpoints(this RouteGroupBuilder apiGroup)
    {
        var accountsGroup = apiGroup.MapGroup("/accounts");

        accountsGroup.MapGet("/", (bool? includeArchived, AccountService accountService) =>
            Results.Ok(new { items = accountService.List(includeArchived == true) }));

        accountsGroup.MapPost("/", (CreateAccountRequest request, AccountService accountService) =>
        {
            var createdAccount = accountService.Create(
                request.Name ?? "",
                request.Type ?? "checking",
                request.Color ?? "#0ea5e9");
            return Results.Json(createdAccount, statusCode: 201);
        });

        accountsGroup.MapPatch("/{id:long}", (long id, UpdateAccountRequest request, AccountService accountService) =>
        {
            var updatedAccount = accountService.Update(
                id,
                request.Name,
                request.Type,
                request.Color,
                request.IsArchived);
            return Results.Ok(updatedAccount);
        });

        accountsGroup.MapDelete("/{id:long}", (long id, AccountService accountService) =>
        {
            accountService.Delete(id);
            return Results.NoContent();
        });
    }
}
