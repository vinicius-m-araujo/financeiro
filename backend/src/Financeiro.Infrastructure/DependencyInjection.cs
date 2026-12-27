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

        services.AddDbContext<FinanceiroDbContext>(dbOptions =>
            dbOptions.UseSqlite($"Data Source={databasePath}"));

        services.AddScoped<IDatabaseHealthCheck, SqliteDatabaseHealthCheck>();
        services.AddScoped<ICategoryRepository, SqliteCategoryRepository>();
        services.AddScoped<ICategoryReader>(provider => provider.GetRequiredService<ICategoryRepository>());
        services.AddScoped<IAccountRepository, SqliteAccountRepository>();
        services.AddScoped<IAccountReader>(provider => provider.GetRequiredService<IAccountRepository>());
        services.AddScoped<ICreditCardRepository, SqliteCreditCardRepository>();
        services.AddScoped<ICreditCardReader>(provider => provider.GetRequiredService<ICreditCardRepository>());
        services.AddScoped<ITransactionRepository, SqliteTransactionRepository>();
        services.AddScoped<ITransactionReader>(provider => provider.GetRequiredService<ITransactionRepository>());
        services.AddScoped<IInstallmentRepository, SqliteInstallmentRepository>();
        services.AddScoped<IRecurrenceRepository, SqliteRecurrenceRepository>();
        services.AddScoped<IRecurrenceSkipReader>(provider => provider.GetRequiredService<IRecurrenceRepository>());
        services.AddScoped<IRecurrenceSkipRecorder>(provider => provider.GetRequiredService<IRecurrenceRepository>());
        services.AddScoped<IRecurrenceRuleUpdater>(provider => provider.GetRequiredService<IRecurrenceRepository>());
        services.AddScoped<IPurchasePlanRepository, SqlitePurchasePlanRepository>();
        services.AddScoped<ISavingsBoxRepository, SqliteSavingsBoxRepository>();
        services.AddScoped<IAnnualGoalRepository, SqliteAnnualGoalRepository>();
        services.AddScoped<IOverviewMetricsReader, SqliteOverviewMetricsReader>();
        services.AddScoped<ITelegramStateRepository, SqliteTelegramStateRepository>();
        services.AddScoped<IAppSettingsRepository, SqliteAppSettingsRepository>();
        services.AddScoped<IAppSettingsReader>(provider => provider.GetRequiredService<IAppSettingsRepository>());
        services.AddSingleton<ITelegramSettingsProbe, HttpTelegramSettingsProbe>();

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
        services.AddScoped<IRecurrenceMaterializer>(provider => provider.GetRequiredService<RecurrenceService>());
        services.AddScoped<ProjectionService>();
        services.AddScoped<PurchasePlanService>();
        services.AddScoped<TransactionService>();
        services.AddScoped<OverviewService>();
        services.AddScoped<SavingsBoxService>();
        services.AddScoped<AnnualGoalService>();
        services.AddScoped<AppSettingsService>();
        services.AddScoped<ImportExportService>();

        return services;
    }
}
