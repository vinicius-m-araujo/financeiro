using Financeiro.Domain;

namespace Financeiro.Api;

public sealed class DomainErrorMiddleware(RequestDelegate next, ILogger<DomainErrorMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext ctx)
    {
        try
        {
            await next(ctx);
        }
        catch (DomainError ex)
        {
            ctx.Response.StatusCode = ex.StatusCode;
            await ctx.Response.WriteAsJsonAsync(new { error = ex.Message, code = ex.Code });
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Erro inesperado na API");
            ctx.Response.StatusCode = 500;
            await ctx.Response.WriteAsJsonAsync(new { error = "Erro interno no servidor." });
        }
    }
}
