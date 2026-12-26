using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class AccountEndpoints
{
    public static void MapAccountEndpoints(this RouteGroupBuilder api)
    {
        var accs = api.MapGroup("/accounts");
        accs.MapGet("/", (HttpRequest req, AccountService s) =>
            Results.Ok(new { items = s.List(req.Query["includeArchived"] == "true") }));
        accs.MapPost("/", async (HttpRequest req, AccountService s) =>
        {
            var b = await ReadJsonAsync(req);
            var created = s.Create(GetStr(b, "name") ?? "", GetStr(b, "type") ?? "checking", GetStr(b, "color") ?? "#0ea5e9");
            return Results.Json(created, statusCode: 201);
        });
        accs.MapPatch("/{id:long}", async (long id, HttpRequest req, AccountService s) =>
        {
            var b = await ReadJsonAsync(req);
            return Results.Ok(s.Update(id, GetStr(b, "name"), GetStr(b, "type"), GetStr(b, "color"), GetBool(b, "isArchived")));
        });
        accs.MapDelete("/{id:long}", (long id, AccountService s) => { s.Delete(id); return Results.NoContent(); });
    }
}
