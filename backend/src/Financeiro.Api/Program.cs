using System.Text.Json;
using Financeiro.Api;
using Financeiro.Application;
using Financeiro.Domain;
using Financeiro.Infrastructure;
using Microsoft.EntityFrameworkCore;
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
builder.Services.AddSingleton<IClock>(SystemClock.Instance);
builder.Services.AddSingleton(new BackupOptions
{
    BackupDir = appEnv.BackupDir,
    RetentionCount = appEnv.BackupRetentionCount,
    SnapshotCooldownMs = appEnv.SnapshotCooldownMs
});
builder.Services.AddSingleton<IBackupProvider>(new SqliteBackupProvider(appEnv.DatabasePath));
builder.Services.AddSingleton<IReadOnlyList<ICsvStatementParser>>([new GenericBrazilianCsvParser()]);

builder.Services.AddDbContext<FinanceiroDbContext>(o =>
    o.UseSqlite($"Data Source={appEnv.DatabasePath}"));

builder.Services.AddScoped<ICategoryRepository, SqliteCategoryRepository>();
builder.Services.AddScoped<ICategoryReader>(sp => sp.GetRequiredService<ICategoryRepository>());
builder.Services.AddScoped<IAccountRepository, SqliteAccountRepository>();
builder.Services.AddScoped<IAccountReader>(sp => sp.GetRequiredService<IAccountRepository>());
builder.Services.AddScoped<ICreditCardRepository, SqliteCreditCardRepository>();
builder.Services.AddScoped<ICreditCardReader>(sp => sp.GetRequiredService<ICreditCardRepository>());
builder.Services.AddScoped<ITransactionRepository, SqliteTransactionRepository>();
builder.Services.AddScoped<ITransactionReader>(sp => sp.GetRequiredService<ITransactionRepository>());
builder.Services.AddScoped<IInstallmentRepository, SqliteInstallmentRepository>();
builder.Services.AddScoped<IRecurrenceRepository, SqliteRecurrenceRepository>();
builder.Services.AddScoped<IRecurrenceSkipRecorder>(sp => sp.GetRequiredService<IRecurrenceRepository>());
builder.Services.AddScoped<IPurchasePlanRepository, SqlitePurchasePlanRepository>();
builder.Services.AddScoped<ISavingsBoxRepository, SqliteSavingsBoxRepository>();
builder.Services.AddScoped<IOverviewMetricsReader, SqliteOverviewMetricsReader>();
builder.Services.AddScoped<ITelegramStateRepository, SqliteTelegramStateRepository>();

builder.Services.AddScoped<CategoryService>();
builder.Services.AddScoped<AccountService>();
builder.Services.AddScoped<CreditCardService>();
builder.Services.AddScoped<InstallmentService>();
builder.Services.AddScoped<RecurrenceService>();
builder.Services.AddScoped<ProjectionService>();
builder.Services.AddScoped<PurchasePlanService>();
builder.Services.AddScoped<TransactionService>();
builder.Services.AddScoped<OverviewService>();
builder.Services.AddScoped<SavingsBoxService>();
builder.Services.AddScoped<ImportExportService>();

builder.Services.AddHostedService<TelegramBotBackgroundService>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<FinanceiroDbContext>();
    FinanceiroDbContext.InitializeDatabase(db);
}

app.Use(async (ctx, next) =>
{
    try
    {
        await next();
    }
    catch (DomainError ex)
    {
        ctx.Response.StatusCode = ex.StatusCode;
        await ctx.Response.WriteAsJsonAsync(new { error = ex.Message, code = ex.Code });
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Erro inesperado na API");
        ctx.Response.StatusCode = 500;
        await ctx.Response.WriteAsJsonAsync(new { error = "Erro interno no servidor." });
    }
});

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
