using Financeiro.Application;
using Financeiro.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Financeiro.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddFinanceiroInfrastructure(
        this IServiceCollection services,
        string databasePath,
        BackupOptions backupOptions)
    {
        services.AddSingleton(backupOptions);
        services.AddSingleton<IBackupProvider>(new SqliteBackupProvider(databasePath));
        services.AddSingleton<IBackupStorage, LocalBackupStorage>();

        services.AddDbContext<FinanceiroDbContext>(o =>
            o.UseSqlite($"Data Source={databasePath}"));

        services.AddScoped<IDatabaseHealthCheck, SqliteDatabaseHealthCheck>();
        services.AddScoped<ICategoryRepository, SqliteCategoryRepository>();
        services.AddScoped<ICategoryReader>(sp => sp.GetRequiredService<ICategoryRepository>());
        services.AddScoped<IAccountRepository, SqliteAccountRepository>();
        services.AddScoped<IAccountReader>(sp => sp.GetRequiredService<IAccountRepository>());
        services.AddScoped<ICreditCardRepository, SqliteCreditCardRepository>();
        services.AddScoped<ICreditCardReader>(sp => sp.GetRequiredService<ICreditCardRepository>());
        services.AddScoped<ITransactionRepository, SqliteTransactionRepository>();
        services.AddScoped<ITransactionReader>(sp => sp.GetRequiredService<ITransactionRepository>());
        services.AddScoped<IInstallmentRepository, SqliteInstallmentRepository>();
        services.AddScoped<IRecurrenceRepository, SqliteRecurrenceRepository>();
        services.AddScoped<IRecurrenceSkipReader>(sp => sp.GetRequiredService<IRecurrenceRepository>());
        services.AddScoped<IRecurrenceSkipRecorder>(sp => sp.GetRequiredService<IRecurrenceRepository>());
        services.AddScoped<IRecurrenceRuleUpdater>(sp => sp.GetRequiredService<IRecurrenceRepository>());
        services.AddScoped<IPurchasePlanRepository, SqlitePurchasePlanRepository>();
        services.AddScoped<ISavingsBoxRepository, SqliteSavingsBoxRepository>();
        services.AddScoped<IOverviewMetricsReader, SqliteOverviewMetricsReader>();
        services.AddScoped<ITelegramStateRepository, SqliteTelegramStateRepository>();

        return services;
    }

    public static IServiceCollection AddFinanceiroApplication(this IServiceCollection services)
    {
        services.AddSingleton<IClock>(SystemClock.Instance);
        services.AddSingleton<IReadOnlyList<ICsvStatementParser>>([new GenericBrazilianCsvParser()]);

        services.AddScoped<CategoryService>();
        services.AddScoped<AccountService>();
        services.AddScoped<CreditCardService>();
        services.AddScoped<InstallmentService>();
        services.AddScoped<RecurrenceService>();
        services.AddScoped<IRecurrenceMaterializer>(sp => sp.GetRequiredService<RecurrenceService>());
        services.AddScoped<ProjectionService>();
        services.AddScoped<PurchasePlanService>();
        services.AddScoped<TransactionService>();
        services.AddScoped<OverviewService>();
        services.AddScoped<SavingsBoxService>();
        services.AddScoped<ImportExportService>();

        return services;
    }
}
