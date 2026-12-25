using System.Text;
using System.Text.Json;
using Financeiro.Application;
using Financeiro.Domain;
using Financeiro.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Api;

public static class Endpoints
{
    public static void MapFinanceiroEndpoints(this WebApplication app)
    {
        var api = app.MapGroup("/api");

        // Health & Overview
        api.MapGet("/health", (FinanceiroDbContext db, IClock clock) =>
        {
            var ok = false;
            try
            {
                using var cmd = db.Database.GetDbConnection().CreateCommand();
                cmd.CommandText = "SELECT 1";
                db.Database.OpenConnection();
                ok = Convert.ToInt32(cmd.ExecuteScalar()) == 1;
            }
            catch { ok = false; }

            return Results.Json(
                new { status = ok ? "ok" : "error", database = ok ? "ok" : "error", timestamp = clock.NowIso() },
                statusCode: ok ? 200 : 503);
        });

        api.MapGet("/overview", (HttpRequest req, OverviewService service) =>
            Results.Ok(service.GetMonthlyOverview(req.Query["month"].FirstOrDefault())));

        // Categories
        var cats = api.MapGroup("/categories");
        cats.MapGet("/", (CategoryService s) => Results.Ok(new { items = s.List() }));
        cats.MapPost("/", async (HttpRequest req, CategoryService s) =>
        {
            var b = await ReadJson(req);
            var created = s.Create(GetStr(b, "name") ?? "", GetStr(b, "type") ?? "expense", GetStr(b, "color") ?? "#64748b");
            return Results.Json(created, statusCode: 201);
        });
        cats.MapPatch("/{id:long}", async (long id, HttpRequest req, CategoryService s) =>
        {
            var b = await ReadJson(req);
            return Results.Ok(s.Update(id, GetStr(b, "name"), GetStr(b, "type"), GetStr(b, "color")));
        });
        cats.MapDelete("/{id:long}", (long id, CategoryService s) => { s.Delete(id); return Results.NoContent(); });

        // Accounts
        var accs = api.MapGroup("/accounts");
        accs.MapGet("/", (HttpRequest req, AccountService s) =>
            Results.Ok(new { items = s.List(req.Query["includeArchived"] == "true") }));
        accs.MapPost("/", async (HttpRequest req, AccountService s) =>
        {
            var b = await ReadJson(req);
            var created = s.Create(GetStr(b, "name") ?? "", GetStr(b, "type") ?? "checking", GetStr(b, "color") ?? "#0ea5e9");
            return Results.Json(created, statusCode: 201);
        });
        accs.MapPatch("/{id:long}", async (long id, HttpRequest req, AccountService s) =>
        {
            var b = await ReadJson(req);
            return Results.Ok(s.Update(id, GetStr(b, "name"), GetStr(b, "type"), GetStr(b, "color"), GetBool(b, "isArchived")));
        });
        accs.MapDelete("/{id:long}", (long id, AccountService s) => { s.Delete(id); return Results.NoContent(); });

        // Credit Cards
        var cards = api.MapGroup("/credit-cards");
        cards.MapGet("/", (HttpRequest req, CreditCardService s) =>
            Results.Ok(new { items = s.List(req.Query["includeArchived"] == "true") }));
        cards.MapPost("/", async (HttpRequest req, CreditCardService s) =>
        {
            var b = await ReadJson(req);
            var created = s.Create(
                GetStr(b, "name") ?? "",
                GetInt(b, "closingDay") ?? 0,
                GetInt(b, "dueDay") ?? 0,
                GetLong(b, "limitCents"),
                GetStr(b, "color") ?? "#8b5cf6");
            return Results.Json(created, statusCode: 201);
        });
        cards.MapPatch("/{id:long}", async (long id, HttpRequest req, CreditCardService s) =>
        {
            var b = await ReadJson(req);
            return Results.Ok(s.Update(
                id,
                GetStr(b, "name"),
                GetInt(b, "closingDay"),
                GetInt(b, "dueDay"),
                GetLong(b, "limitCents"),
                b.TryGetProperty("limitCents", out _),
                GetStr(b, "color"),
                GetBool(b, "isArchived")));
        });
        cards.MapDelete("/{id:long}", (long id, CreditCardService s) => { s.Delete(id); return Results.NoContent(); });
        cards.MapGet("/{id:long}/invoice", (long id, HttpRequest req, CreditCardService s, IClock clock) =>
            Results.Ok(s.GetInvoice(id, req.Query["month"].FirstOrDefault() ?? clock.CurrentMonthKey())));
        cards.MapPost("/{id:long}/invoice/pay", async (long id, HttpRequest req, CreditCardService s, IClock clock) =>
        {
            var b = await ReadJson(req);
            var month = GetStr(b, "month") ?? clock.CurrentMonthKey();
            return Results.Ok(new { updatedCount = s.PayInvoice(id, month) });
        });

        // Installments
        var inst = api.MapGroup("/installments");
        inst.MapGet("/", (InstallmentService s) => Results.Ok(new { items = s.ListGroups() }));
        inst.MapPost("/", async (HttpRequest req, InstallmentService s) =>
        {
            var b = await ReadJson(req);
            var (group, txs) = s.CreatePurchase(
                GetStr(b, "description") ?? "",
                GetLong(b, "totalAmountCents") ?? 0,
                GetInt(b, "installmentCount") ?? 1,
                GetStr(b, "purchaseDate") ?? "",
                GetInt(b, "paidInstallmentsCount") ?? 0,
                GetLong(b, "creditCardId"),
                GetLong(b, "accountId"),
                GetLong(b, "categoryId"),
                GetStr(b, "firstCompetenceMonth"),
                "manual",
                GetStr(b, "notes"));
            return Results.Json(new { group, transactions = txs }, statusCode: 201);
        });
        inst.MapDelete("/{id:long}", (long id, InstallmentService s) => { s.DeleteGroup(id); return Results.NoContent(); });

        // Recurrences
        var rec = api.MapGroup("/recurrences");
        rec.MapGet("/", (RecurrenceService s) => Results.Ok(new { items = s.List() }));
        rec.MapPost("/", async (HttpRequest req, RecurrenceService s) =>
        {
            var b = await ReadJson(req);
            var created = s.Create(
                GetStr(b, "description") ?? "",
                GetStr(b, "type") ?? "expense",
                GetLong(b, "amountCents") ?? 0,
                GetStr(b, "frequency") ?? "monthly",
                GetInt(b, "dayOfMonth") ?? 1,
                GetLong(b, "categoryId"),
                GetLong(b, "accountId"),
                GetLong(b, "creditCardId"),
                GetStr(b, "startMonth") ?? "",
                GetStr(b, "endMonth"),
                GetStr(b, "initialStatus") ?? "pending");
            return Results.Json(created, statusCode: 201);
        });
        rec.MapPatch("/{id:long}", async (long id, HttpRequest req, RecurrenceService s) =>
        {
            var b = await ReadJson(req);
            return Results.Ok(s.Update(id, new RecurringRulePatch(
                Description: GetStr(b, "description"),
                Type: GetStr(b, "type"),
                AmountCents: GetLong(b, "amountCents"),
                Frequency: GetStr(b, "frequency"),
                DayOfMonth: GetInt(b, "dayOfMonth"),
                UpdateCategoryId: b.TryGetProperty("categoryId", out _),
                CategoryId: GetLong(b, "categoryId"),
                UpdateAccountId: b.TryGetProperty("accountId", out _),
                AccountId: GetLong(b, "accountId"),
                UpdateCreditCardId: b.TryGetProperty("creditCardId", out _),
                CreditCardId: GetLong(b, "creditCardId"),
                StartMonth: GetStr(b, "startMonth"),
                UpdateEndMonth: b.TryGetProperty("endMonth", out _),
                EndMonth: GetStr(b, "endMonth"),
                IsActive: GetBool(b, "isActive"))));
        });
        rec.MapDelete("/{id:long}", (long id, RecurrenceService s) => { s.Delete(id); return Results.NoContent(); });
        rec.MapPost("/materialize", async (HttpRequest req, RecurrenceService s, IClock clock) =>
        {
            var b = await ReadJson(req);
            var month = GetStr(b, "month") ?? clock.CurrentMonthKey();
            var created = s.MaterializeMonth(month);
            return Results.Ok(new { month, createdCount = created.Count, items = created });
        });

        // Projection
        api.MapGet("/projection", (HttpRequest req, ProjectionService s) =>
        {
            var months = int.TryParse(req.Query["months"], out var m) ? m : 6;
            var (startMonth, count, points) = s.GetProjection(req.Query["startMonth"].FirstOrDefault(), months);
            return Results.Ok(new { startMonth, months = count, points });
        });

        // Purchase Plans
        var plans = api.MapGroup("/purchase-plans");
        plans.MapGet("/", (PurchasePlanService s) => Results.Ok(new { items = s.List() }));
        plans.MapPost("/", async (HttpRequest req, PurchasePlanService s) =>
        {
            var b = await ReadJson(req);
            var created = s.Create(
                GetStr(b, "name") ?? "",
                GetLong(b, "estimatedAmountCents") ?? 0,
                GetInt(b, "installmentCount") ?? 1,
                GetStr(b, "plannedStartMonth") ?? "",
                GetLong(b, "creditCardId"),
                GetLong(b, "categoryId"),
                GetStr(b, "priority") ?? "medium",
                GetBool(b, "isSimulated") ?? true,
                GetStr(b, "notes"));
            return Results.Json(created, statusCode: 201);
        });
        plans.MapPatch("/{id:long}", async (long id, HttpRequest req, PurchasePlanService s) =>
        {
            var b = await ReadJson(req);
            return Results.Ok(s.Update(
                id,
                GetStr(b, "name"),
                GetLong(b, "estimatedAmountCents"),
                GetInt(b, "installmentCount"),
                b.TryGetProperty("creditCardId", out _),
                GetLong(b, "creditCardId"),
                b.TryGetProperty("categoryId", out _),
                GetLong(b, "categoryId"),
                GetStr(b, "plannedStartMonth"),
                GetStr(b, "priority"),
                GetBool(b, "isSimulated"),
                GetStr(b, "status"),
                b.TryGetProperty("notes", out _),
                GetStr(b, "notes")));
        });
        plans.MapPost("/{id:long}/convert", async (long id, HttpRequest req, PurchasePlanService s) =>
        {
            var b = await ReadJson(req);
            var (plan, created) = s.ConvertToPurchase(id, GetStr(b, "purchaseDate"), GetStr(b, "firstCompetenceMonth"));
            return Results.Json(new { plan, created }, statusCode: 201);
        });
        plans.MapDelete("/{id:long}", (long id, PurchasePlanService s) => { s.Delete(id); return Results.NoContent(); });

        // Savings Boxes
        var boxes = api.MapGroup("/savings-boxes");
        boxes.MapGet("/", (HttpRequest req, SavingsBoxService s) =>
        {
            var (items, totalSaved, totalTarget) = s.List(req.Query["includeArchived"] == "true");
            return Results.Ok(new { items, totalSavedCents = totalSaved, totalTargetCents = totalTarget });
        });
        boxes.MapPost("/", async (HttpRequest req, SavingsBoxService s) =>
        {
            var b = await ReadJson(req);
            var created = s.Create(
                GetStr(b, "name") ?? "",
                GetLong(b, "targetAmountCents") ?? 0,
                GetLong(b, "initialAmountCents") ?? 0,
                GetStr(b, "targetMonth"),
                GetLong(b, "monthlyContributionCents"),
                GetBool(b, "createRecurringExpense") ?? false,
                GetStr(b, "color"),
                GetStr(b, "notes"));
            return Results.Json(created, statusCode: 201);
        });
        boxes.MapPatch("/{id:long}", async (long id, HttpRequest req, SavingsBoxService s) =>
        {
            var b = await ReadJson(req);
            return Results.Ok(s.Update(
                id,
                GetStr(b, "name"),
                GetLong(b, "targetAmountCents"),
                b.TryGetProperty("targetMonth", out _),
                GetStr(b, "targetMonth"),
                GetStr(b, "color"),
                b.TryGetProperty("notes", out _),
                GetStr(b, "notes"),
                GetBool(b, "isArchived")));
        });
        boxes.MapDelete("/{id:long}", (long id, SavingsBoxService s) => { s.Delete(id); return Results.NoContent(); });
        boxes.MapGet("/{id:long}/movements", (long id, SavingsBoxService s) => Results.Ok(new { items = s.ListMovements(id) }));
        boxes.MapPost("/{id:long}/movements", async (long id, HttpRequest req, SavingsBoxService s) =>
        {
            var b = await ReadJson(req);
            var (box, mov) = s.RecordMovement(
                id,
                GetStr(b, "type") ?? "deposit",
                GetLong(b, "amountCents") ?? 0,
                GetStr(b, "movementDate"),
                GetStr(b, "notes"),
                GetBool(b, "createTransaction") ?? false);
            return Results.Json(new { box, movement = mov }, statusCode: 201);
        });

        // Transactions
        var txs = api.MapGroup("/transactions");
        txs.MapGet("/", (HttpRequest req, TransactionService s, IClock clock) =>
        {
            var month = req.Query["month"].FirstOrDefault() ?? clock.CurrentMonthKey();
            var items = s.List(new TransactionFilter(
                month,
                req.Query["type"].FirstOrDefault(),
                req.Query["status"].FirstOrDefault(),
                ParseQueryLong(req.Query["categoryId"]),
                ParseQueryLong(req.Query["accountId"]),
                ParseQueryLong(req.Query["creditCardId"])));
            return Results.Ok(new { month, items });
        });
        txs.MapPost("/", async (HttpRequest req, TransactionService s) =>
        {
            var b = await ReadJson(req);
            var created = s.Create(
                GetStr(b, "description") ?? "",
                GetStr(b, "type") ?? "expense",
                GetLong(b, "amountCents") ?? 0,
                GetStr(b, "transactionDate") ?? "",
                GetStr(b, "status") ?? "paid",
                GetStr(b, "competenceMonth"),
                GetLong(b, "categoryId"),
                GetLong(b, "accountId"),
                GetLong(b, "creditCardId"),
                "manual",
                GetStr(b, "notes"));
            return Results.Json(created, statusCode: 201);
        });
        txs.MapPatch("/{id:long}", async (long id, HttpRequest req, TransactionService s) =>
        {
            var b = await ReadJson(req);
            var patch = new UpdateTransactionData(
                Description: GetStr(b, "description"),
                Type: GetStr(b, "type"),
                AmountCents: GetLong(b, "amountCents"),
                TransactionDate: GetStr(b, "transactionDate"),
                CompetenceMonth: GetStr(b, "competenceMonth"),
                Status: GetStr(b, "status"),
                UpdateCategoryId: b.TryGetProperty("categoryId", out _),
                CategoryId: GetLong(b, "categoryId"),
                UpdateAccountId: b.TryGetProperty("accountId", out _),
                AccountId: GetLong(b, "accountId"),
                UpdateCreditCardId: b.TryGetProperty("creditCardId", out _),
                CreditCardId: GetLong(b, "creditCardId"),
                UpdateNotes: b.TryGetProperty("notes", out _),
                Notes: GetStr(b, "notes"));
            return Results.Ok(s.Update(id, patch, GetBool(b, "applyToFuture") ?? true));
        });
        txs.MapPatch("/{id:long}/status", async (long id, HttpRequest req, TransactionService s) =>
        {
            var b = await ReadJson(req);
            return Results.Ok(s.UpdateStatus(id, GetStr(b, "status") ?? "paid"));
        });
        txs.MapDelete("/{id:long}", (long id, TransactionService s) => { s.Delete(id); return Results.NoContent(); });

        // Import / Export & Backup
        var io = api.MapGroup("/import-export");
        io.MapPost("/csv/preview", async (HttpRequest req, ImportExportService s) =>
        {
            var b = await ReadJson(req);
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
            var b = await ReadJson(req);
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
            var fullPath = s.ResolveBackupPath(backup.Filename);
            return Results.File(await File.ReadAllBytesAsync(fullPath, ct), "application/octet-stream", backup.Filename);
        });
        io.MapPost("/backup/snapshot", async (HttpRequest req, ImportExportService s, CancellationToken ct) =>
        {
            var b = await ReadJson(req);
            var (created, backup) = await s.CreateSnapshotAsync(GetBool(b, "force") ?? false, ct);
            return Results.Ok(new { created, backup });
        });
        io.MapGet("/backups", (ImportExportService s) => Results.Ok(new { items = s.ListBackups() }));
        io.MapGet("/backups/{filename}", async (string filename, ImportExportService s, CancellationToken ct) =>
        {
            var fullPath = s.ResolveBackupPath(filename);
            return Results.File(await File.ReadAllBytesAsync(fullPath, ct), "application/octet-stream", filename);
        });
    }

    private static async Task<JsonElement> ReadJson(HttpRequest req)
    {
        if (req.ContentLength is 0) return JsonDocument.Parse("{}").RootElement.Clone();
        try
        {
            using var doc = await JsonDocument.ParseAsync(req.Body);
            return doc.RootElement.Clone();
        }
        catch
        {
            return JsonDocument.Parse("{}").RootElement.Clone();
        }
    }

    private static string? GetStr(JsonElement el, string prop) =>
        el.ValueKind == JsonValueKind.Object && el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.String
            ? v.GetString()
            : null;

    private static long? GetLong(JsonElement el, string prop) =>
        el.ValueKind == JsonValueKind.Object && el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt64(out var n)
            ? n
            : null;

    private static int? GetInt(JsonElement el, string prop) =>
        el.ValueKind == JsonValueKind.Object && el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n)
            ? n
            : null;

    private static bool? GetBool(JsonElement el, string prop) =>
        el.ValueKind == JsonValueKind.Object && el.TryGetProperty(prop, out var v) && v.ValueKind is JsonValueKind.True or JsonValueKind.False
            ? v.GetBoolean()
            : null;

    private static long? ParseQueryLong(Microsoft.Extensions.Primitives.StringValues values) =>
        long.TryParse(values.FirstOrDefault(), out var n) && n > 0 ? n : null;
}
