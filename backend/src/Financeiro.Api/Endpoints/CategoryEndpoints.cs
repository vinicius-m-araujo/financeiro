using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class CategoryEndpoints
{
    public static void MapCategoryEndpoints(this RouteGroupBuilder api)
    {
        var cats = api.MapGroup("/categories");
        cats.MapGet("/", (CategoryService s) => Results.Ok(new { items = s.List() }));
        cats.MapPost("/", async (HttpRequest req, CategoryService s) =>
        {
            var b = await ReadJsonAsync(req);
            var created = s.Create(GetStr(b, "name") ?? "", GetStr(b, "type") ?? "expense", GetStr(b, "color") ?? "#64748b");
            return Results.Json(created, statusCode: 201);
        });
        cats.MapPatch("/{id:long}", async (long id, HttpRequest req, CategoryService s) =>
        {
            var b = await ReadJsonAsync(req);
            return Results.Ok(s.Update(id, GetStr(b, "name"), GetStr(b, "type"), GetStr(b, "color")));
        });
        cats.MapDelete("/{id:long}", (long id, CategoryService s) => { s.Delete(id); return Results.NoContent(); });
    }
}
