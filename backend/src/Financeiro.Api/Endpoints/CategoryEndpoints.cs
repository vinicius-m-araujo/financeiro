using Financeiro.Application;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class CategoryEndpoints
{
    public static void MapCategoryEndpoints(this RouteGroupBuilder apiGroup)
    {
        var categoriesGroup = apiGroup.MapGroup("/categories");

        categoriesGroup.MapGet("/", (CategoryService categoryService) =>
            Results.Ok(new { items = categoryService.List() }));

        categoriesGroup.MapPost("/", async (HttpRequest request, CategoryService categoryService) =>
        {
            var body = await ReadJsonAsync(request);
            var createdCategory = categoryService.Create(
                GetString(body, "name") ?? "",
                GetString(body, "type") ?? "expense",
                GetString(body, "color") ?? "#64748b");
            return Results.Json(createdCategory, statusCode: 201);
        });

        categoriesGroup.MapPatch("/{id:long}", async (long id, HttpRequest request, CategoryService categoryService) =>
        {
            var body = await ReadJsonAsync(request);
            var updatedCategory = categoryService.Update(
                id,
                GetString(body, "name"),
                GetString(body, "type"),
                GetString(body, "color"));
            return Results.Ok(updatedCategory);
        });

        categoriesGroup.MapDelete("/{id:long}", (long id, CategoryService categoryService) =>
        {
            categoryService.Delete(id);
            return Results.NoContent();
        });
    }
}
