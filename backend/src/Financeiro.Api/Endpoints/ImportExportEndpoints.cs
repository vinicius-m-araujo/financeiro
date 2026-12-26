using System.Text;
using System.Text.Json;
using Financeiro.Application;
using Financeiro.Domain;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class ImportExportEndpoints
{
    public static void MapImportExportEndpoints(this RouteGroupBuilder apiGroup)
    {
        var importExportGroup = apiGroup.MapGroup("/import-export");

        importExportGroup.MapPost("/csv/preview", async (HttpRequest request, ImportExportService importExportService) =>
        {
            var body = await ReadJsonAsync(request);
            CsvColumnMapping? columnMapping = null;
            if (body.TryGetProperty("mapping", out var mappingElement) && mappingElement.ValueKind == JsonValueKind.Object)
            {
                columnMapping = new CsvColumnMapping(
                    GetString(mappingElement, "dateColumn") ?? "",
                    GetString(mappingElement, "descriptionColumn") ?? "",
                    GetString(mappingElement, "amountColumn") ?? "",
                    GetBoolean(mappingElement, "invertSign") ?? false);
            }
            var preview = importExportService.PreviewCsv(
                GetString(body, "csvText") ?? "",
                GetString(body, "parserId"),
                columnMapping);
            return Results.Ok(preview);
        });

        importExportGroup.MapPost("/csv/commit", async (HttpRequest request, ImportExportService importExportService) =>
        {
            var body = await ReadJsonAsync(request);
            var rows = new List<ImportCsvCommitRow>();
            if (body.TryGetProperty("rows", out var rowsArray) && rowsArray.ValueKind == JsonValueKind.Array)
            {
                foreach (var rowElement in rowsArray.EnumerateArray())
                {
                    rows.Add(new ImportCsvCommitRow(
                        GetString(rowElement, "transactionDate") ?? "",
                        GetString(rowElement, "description") ?? "",
                        GetString(rowElement, "type") ?? "expense",
                        GetInt64(rowElement, "amountCents") ?? 0,
                        GetString(rowElement, "status"),
                        GetString(rowElement, "competenceMonth"),
                        GetInt64(rowElement, "categoryId"),
                        GetInt64(rowElement, "accountId"),
                        GetInt64(rowElement, "creditCardId")));
                }
            }
            var createdTransactions = importExportService.CommitCsv(
                rows,
                GetInt64(body, "defaultCreditCardId"),
                GetInt64(body, "defaultAccountId"),
                GetInt64(body, "defaultCategoryId"));
            return Results.Json(new { importedCount = createdTransactions.Count, items = createdTransactions }, statusCode: 201);
        });

        importExportGroup.MapGet("/csv/template", (ImportExportService importExportService) =>
            Results.File(
                Encoding.UTF8.GetBytes(importExportService.GetCsvTemplate()),
                "text/csv; charset=utf-8",
                "modelo-importacao-financeiro.csv"));

        importExportGroup.MapGet("/csv/export", (HttpRequest request, ImportExportService importExportService, IClock clock) =>
        {
            var month = request.Query["month"].FirstOrDefault() ?? clock.CurrentMonthKey();
            return Results.File(
                Encoding.UTF8.GetBytes(importExportService.ExportMonthCsv(month)),
                "text/csv; charset=utf-8",
                $"financeiro-{month}.csv");
        });

        importExportGroup.MapGet("/backup", async (ImportExportService importExportService, CancellationToken cancellationToken) =>
        {
            var backup = await importExportService.CreateBackupAsync("download", cancellationToken);
            var bytes = await importExportService.ReadBackupBytesAsync(backup.Filename, cancellationToken);
            return Results.File(bytes, "application/octet-stream", backup.Filename);
        });

        importExportGroup.MapPost("/backup/snapshot", async (HttpRequest request, ImportExportService importExportService, CancellationToken cancellationToken) =>
        {
            var body = await ReadJsonAsync(request);
            var forceSnapshot = GetBoolean(body, "force") ?? false;
            var (created, backup) = await importExportService.CreateSnapshotAsync(forceSnapshot, cancellationToken);
            return Results.Ok(new { created, backup });
        });

        importExportGroup.MapGet("/backups", (ImportExportService importExportService) =>
            Results.Ok(new { items = importExportService.ListBackups() }));

        importExportGroup.MapGet("/backups/{filename}", async (string filename, ImportExportService importExportService, CancellationToken cancellationToken) =>
        {
            var bytes = await importExportService.ReadBackupBytesAsync(filename, cancellationToken);
            return Results.File(bytes, "application/octet-stream", filename);
        });
    }
}
