using System.Text;
using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Api;

internal static class ImportExportEndpoints
{
    public static void MapImportExportEndpoints(this RouteGroupBuilder apiGroup)
    {
        var importExportGroup = apiGroup.MapGroup("/import-export");

        importExportGroup.MapPost("/csv/preview", (CsvPreviewRequest request, ImportExportService importExportService) =>
        {
            var preview = importExportService.PreviewCsv(
                request.CsvText ?? "",
                request.ParserId,
                request.Mapping?.ToDomain());
            return Results.Ok(preview);
        });

        importExportGroup.MapPost("/csv/commit", (CsvCommitRequest request, ImportExportService importExportService) =>
        {
            var rows = (request.Rows ?? []).Select(row => row.ToCommand()).ToList();
            var createdTransactions = importExportService.CommitCsv(
                rows,
                request.DefaultCreditCardId,
                request.DefaultAccountId,
                request.DefaultCategoryId);
            return Results.Json(new { importedCount = createdTransactions.Count, items = createdTransactions }, statusCode: 201);
        });

        importExportGroup.MapGet("/csv/template", (ImportExportService importExportService) =>
            Results.File(
                Encoding.UTF8.GetBytes(importExportService.GetCsvTemplate()),
                "text/csv; charset=utf-8",
                "modelo-importacao-financeiro.csv"));

        importExportGroup.MapGet("/csv/export", (string? month, ImportExportService importExportService, IClock clock) =>
        {
            var resolvedMonth = string.IsNullOrWhiteSpace(month) ? clock.CurrentMonthKey() : month;
            return Results.File(
                Encoding.UTF8.GetBytes(importExportService.ExportMonthCsv(resolvedMonth)),
                "text/csv; charset=utf-8",
                $"financeiro-{resolvedMonth}.csv");
        });

        importExportGroup.MapGet("/backup", async (ImportExportService importExportService, CancellationToken cancellationToken) =>
        {
            var backup = await importExportService.CreateBackupAsync("download", cancellationToken);
            var bytes = await importExportService.ReadBackupBytesAsync(backup.Filename, cancellationToken);
            return Results.File(bytes, "application/octet-stream", backup.Filename);
        });

        importExportGroup.MapPost("/backup/snapshot", async (SnapshotBackupRequest? request, ImportExportService importExportService, CancellationToken cancellationToken) =>
        {
            var (created, backup) = await importExportService.CreateSnapshotAsync(request?.Force ?? false, cancellationToken);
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
