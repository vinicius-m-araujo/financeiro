using Financeiro.Domain;

namespace Financeiro.Api;

public sealed class DomainErrorMiddleware(RequestDelegate next, ILogger<DomainErrorMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext httpContext)
    {
        try
        {
            await next(httpContext);
        }
        catch (DomainError domainError)
        {
            httpContext.Response.StatusCode = domainError.StatusCode;
            await httpContext.Response.WriteAsJsonAsync(new { error = domainError.Message, code = domainError.Code });
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Erro inesperado na API");
            httpContext.Response.StatusCode = 500;
            await httpContext.Response.WriteAsJsonAsync(new { error = "Erro interno no servidor." });
        }
    }
}
