using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class AccountEndpoints
{
    public static void MapAccountEndpoints(this RouteGroupBuilder apiGroup)
    {
        var accountsGroup = apiGroup.MapGroup("/accounts");

        accountsGroup.MapGet("/", (HttpRequest request, AccountService accountService) =>
        {
            var includeArchived = request.Query["includeArchived"] == "true";
            return Results.Ok(new { items = accountService.List(includeArchived) });
        });

        accountsGroup.MapPost("/", async (HttpRequest request, AccountService accountService) =>
        {
            var body = await ReadJsonAsync(request);
            var createdAccount = accountService.Create(
                GetString(body, "name") ?? "",
                GetString(body, "type") ?? "checking",
                GetString(body, "color") ?? "#0ea5e9");
            return Results.Json(createdAccount, statusCode: 201);
        });

        accountsGroup.MapPatch("/{id:long}", async (long id, HttpRequest request, AccountService accountService) =>
        {
            var body = await ReadJsonAsync(request);
            var updatedAccount = accountService.Update(
                id,
                GetString(body, "name"),
                GetString(body, "type"),
                GetString(body, "color"),
                GetBoolean(body, "isArchived"));
            return Results.Ok(updatedAccount);
        });

        accountsGroup.MapDelete("/{id:long}", (long id, AccountService accountService) =>
        {
            accountService.Delete(id);
            return Results.NoContent();
        });
    }
}
