using Financeiro.Application;

namespace Financeiro.Api;

internal static class CategoryEndpoints
{
    public static void MapCategoryEndpoints(this RouteGroupBuilder apiGroup)
    {
        var categoriesGroup = apiGroup.MapGroup("/categories");

        categoriesGroup.MapGet("/", (CategoryService categoryService) =>
            Results.Ok(new { items = categoryService.List() }));

        categoriesGroup.MapPost("/", (CreateCategoryRequest request, CategoryService categoryService) =>
        {
            var createdCategory = categoryService.Create(
                request.Name ?? "",
                request.Type ?? "expense",
                request.Color ?? "#64748b");
            return Results.Json(createdCategory, statusCode: 201);
        });

        categoriesGroup.MapPatch("/{id:long}", (long id, UpdateCategoryRequest request, CategoryService categoryService) =>
        {
            var updatedCategory = categoryService.Update(id, request.Name, request.Type, request.Color);
            return Results.Ok(updatedCategory);
        });

        categoriesGroup.MapDelete("/{id:long}", (long id, CategoryService categoryService) =>
        {
            categoryService.Delete(id);
            return Results.NoContent();
        });
    }
}
