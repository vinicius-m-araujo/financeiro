using System.Text.Json;
using Financeiro.Api;
using Financeiro.Application;
using Financeiro.Infrastructure;
using Microsoft.Extensions.FileProviders;

var appEnv = AppEnv.Load();
Directory.CreateDirectory(Path.GetDirectoryName(appEnv.DatabasePath)!);

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls($"http://0.0.0.0:{appEnv.Port}");

builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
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
    var db = scope.ServiceProvider.GetRequiredService<FinanceiroDbContext>();
    DatabaseInitializer.Initialize(db);
}

app.UseMiddleware<DomainErrorMiddleware>();
app.MapFinanceiroEndpoints();

if (Directory.Exists(appEnv.ClientDistPath))
{
    var provider = new PhysicalFileProvider(appEnv.ClientDistPath);
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = provider });
    app.UseStaticFiles(new StaticFileOptions { FileProvider = provider });
    app.MapFallback(async ctx =>
    {
        if (ctx.Request.Path.StartsWithSegments("/api"))
        {
            ctx.Response.StatusCode = 404;
            await ctx.Response.WriteAsJsonAsync(new { error = "Rota não encontrada" });
            return;
        }
        var indexPath = Path.Combine(appEnv.ClientDistPath, "index.html");
        ctx.Response.ContentType = "text/html; charset=utf-8";
        await ctx.Response.SendFileAsync(indexPath);
    });
}

if (appEnv.AutoBackupOnShutdown)
{
    app.Lifetime.ApplicationStopping.Register(() =>
    {
        try
        {
            using var scope = app.Services.CreateScope();
            var io = scope.ServiceProvider.GetRequiredService<ImportExportService>();
            var backup = io.CreateBackupAsync("shutdown").GetAwaiter().GetResult();
            Console.WriteLine($"Backup automático salvo: {backup.Filename} ({backup.SizeBytes} bytes)");
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"Erro ao gerar backup automático no encerramento: {ex.Message}");
        }
    });
}

Console.WriteLine($"Servidor .NET 10 rodando em http://localhost:{appEnv.Port}");
app.Run();
