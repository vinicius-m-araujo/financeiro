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
            httpContext.Response.StatusCode = MapStatusCode(domainError);
            await httpContext.Response.WriteAsJsonAsync(new { error = domainError.Message, code = domainError.Code });
        }
        catch (BadHttpRequestException)
        {
            httpContext.Response.StatusCode = StatusCodes.Status400BadRequest;
            await httpContext.Response.WriteAsJsonAsync(new { error = "Payload JSON inválido.", code = "VALIDATION_ERROR" });
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Erro inesperado na API");
            httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
            await httpContext.Response.WriteAsJsonAsync(new { error = "Erro interno no servidor." });
        }
    }

    private static int MapStatusCode(DomainError domainError) => domainError switch
    {
        ValidationError => StatusCodes.Status400BadRequest,
        NotFoundError => StatusCodes.Status404NotFound,
        ConflictError => StatusCodes.Status409Conflict,
        _ => StatusCodes.Status400BadRequest
    };
}
