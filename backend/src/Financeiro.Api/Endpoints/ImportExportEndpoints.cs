using System.Text;
using System.Text.Json;
using Financeiro.Application;
using Financeiro.Domain;
using static Financeiro.Api.JsonRequestHelper;

namespace Financeiro.Api;

internal static class ImportExportEndpoints
{
    public static void MapImportExportEndpoints(this RouteGroupBuilder api)
    {
        var io = api.MapGroup("/import-export");
        io.MapPost("/csv/preview", async (HttpRequest req, ImportExportService s) =>
        {
            var b = await ReadJsonAsync(req);
            CsvColumnMapping? mapping = null;
            if (b.TryGetProperty("mapping", out var m) && m.ValueKind == JsonValueKind.Object)
            {
                mapping = new CsvColumnMapping(
                    GetStr(m, "dateColumn") ?? "",
                    GetStr(m, "descriptionColumn") ?? "",
                    GetStr(m, "amountColumn") ?? "",
                    GetBool(m, "invertSign") ?? false);
            }
            return Results.Ok(s.PreviewCsv(GetStr(b, "csvText") ?? "", GetStr(b, "parserId"), mapping));
        });
        io.MapPost("/csv/commit", async (HttpRequest req, ImportExportService s) =>
        {
            var b = await ReadJsonAsync(req);
            var rows = new List<ImportCsvCommitRow>();
            if (b.TryGetProperty("rows", out var arr) && arr.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in arr.EnumerateArray())
                {
                    rows.Add(new ImportCsvCommitRow(
                        GetStr(el, "transactionDate") ?? "",
                        GetStr(el, "description") ?? "",
                        GetStr(el, "type") ?? "expense",
                        GetLong(el, "amountCents") ?? 0,
                        GetStr(el, "status"),
                        GetStr(el, "competenceMonth"),
                        GetLong(el, "categoryId"),
                        GetLong(el, "accountId"),
                        GetLong(el, "creditCardId")));
                }
            }
            var created = s.CommitCsv(rows, GetLong(b, "defaultCreditCardId"), GetLong(b, "defaultAccountId"), GetLong(b, "defaultCategoryId"));
            return Results.Json(new { importedCount = created.Count, items = created }, statusCode: 201);
        });
        io.MapGet("/csv/template", (ImportExportService s) =>
            Results.File(Encoding.UTF8.GetBytes(s.GetCsvTemplate()), "text/csv; charset=utf-8", "modelo-importacao-financeiro.csv"));
        io.MapGet("/csv/export", (HttpRequest req, ImportExportService s, IClock clock) =>
        {
            var month = req.Query["month"].FirstOrDefault() ?? clock.CurrentMonthKey();
            return Results.File(Encoding.UTF8.GetBytes(s.ExportMonthCsv(month)), "text/csv; charset=utf-8", $"financeiro-{month}.csv");
        });
        io.MapGet("/backup", async (ImportExportService s, CancellationToken ct) =>
        {
            var backup = await s.CreateBackupAsync("download", ct);
            var bytes = await s.ReadBackupBytesAsync(backup.Filename, ct);
            return Results.File(bytes, "application/octet-stream", backup.Filename);
        });
        io.MapPost("/backup/snapshot", async (HttpRequest req, ImportExportService s, CancellationToken ct) =>
        {
            var b = await ReadJsonAsync(req);
            var (created, backup) = await s.CreateSnapshotAsync(GetBool(b, "force") ?? false, ct);
            return Results.Ok(new { created, backup });
        });
        io.MapGet("/backups", (ImportExportService s) => Results.Ok(new { items = s.ListBackups() }));
        io.MapGet("/backups/{filename}", async (string filename, ImportExportService s, CancellationToken ct) =>
        {
            var bytes = await s.ReadBackupBytesAsync(filename, ct);
            return Results.File(bytes, "application/octet-stream", filename);
        });
    }
}
