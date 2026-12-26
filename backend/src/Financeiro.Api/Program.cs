using System.Text.Json;
using Financeiro.Api;
using Financeiro.Application;
using Financeiro.Infrastructure;
using Microsoft.Extensions.FileProviders;

var appEnv = AppEnv.Load();
Directory.CreateDirectory(Path.GetDirectoryName(appEnv.DatabasePath)!);

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls($"http://0.0.0.0:{appEnv.Port}");

builder.Services.ConfigureHttpJsonOptions(jsonOptions =>
{
    jsonOptions.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    jsonOptions.SerializerOptions.Converters.Add(new PatchValueJsonConverterFactory());
});

builder.Services.AddSingleton(appEnv);
builder.Services.AddFinanceiroApplication();
builder.Services.AddFinanceiroInfrastructure(
    appEnv.DatabasePath,
    new BackupOptions
    {
        BackupDir = appEnv.BackupDir,
        RetentionCount = appEnv.BackupRetentionCount,
        SnapshotCooldownMs = appEnv.SnapshotCooldownMs
    });
builder.Services.AddHostedService<TelegramBotBackgroundService>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<FinanceiroDbContext>();
    DatabaseInitializer.Initialize(dbContext);
}

app.UseMiddleware<DomainErrorMiddleware>();
app.MapFinanceiroEndpoints();

if (Directory.Exists(appEnv.ClientDistPath))
{
    var staticFileProvider = new PhysicalFileProvider(appEnv.ClientDistPath);
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = staticFileProvider });
    app.UseStaticFiles(new StaticFileOptions { FileProvider = staticFileProvider });
    app.MapFallback(async httpContext =>
    {
        if (httpContext.Request.Path.StartsWithSegments("/api"))
        {
            httpContext.Response.StatusCode = 404;
            await httpContext.Response.WriteAsJsonAsync(new { error = "Rota não encontrada" });
            return;
        }
        var indexPath = Path.Combine(appEnv.ClientDistPath, "index.html");
        httpContext.Response.ContentType = "text/html; charset=utf-8";
        await httpContext.Response.SendFileAsync(indexPath);
    });
}

if (appEnv.AutoBackupOnShutdown)
{
    app.Lifetime.ApplicationStopping.Register(() =>
    {
        try
        {
            using var scope = app.Services.CreateScope();
            var importExportService = scope.ServiceProvider.GetRequiredService<ImportExportService>();
            var backup = importExportService.CreateBackupAsync("shutdown").GetAwaiter().GetResult();
            Console.WriteLine($"Backup automático salvo: {backup.Filename} ({backup.SizeBytes} bytes)");
        }
        catch (Exception exception)
        {
            Console.Error.WriteLine($"Erro ao gerar backup automático no encerramento: {exception.Message}");
        }
    });
}

Console.WriteLine($"Servidor .NET 10 rodando em http://localhost:{appEnv.Port}");
app.Run();
