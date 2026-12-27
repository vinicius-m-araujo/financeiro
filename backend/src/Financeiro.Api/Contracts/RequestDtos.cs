using Financeiro.Application;
using Financeiro.Domain;

namespace Financeiro.Api;

public sealed record CreateCategoryRequest(
    string? Name = null,
    string? Type = null,
    string? Color = null);

public sealed record UpdateCategoryRequest(
    string? Name = null,
    string? Type = null,
    string? Color = null);

public sealed record CreateAccountRequest(
    string? Name = null,
    string? Type = null,
    string? Color = null);

public sealed record UpdateAccountRequest(
    string? Name = null,
    string? Type = null,
    string? Color = null,
    bool? IsArchived = null);

public sealed record CreateCreditCardRequest(
    string? Name = null,
    int? ClosingDay = null,
    int? DueDay = null,
    long? LimitCents = null,
    string? Color = null);

public sealed record UpdateCreditCardRequest(
    string? Name = null,
    int? ClosingDay = null,
    int? DueDay = null,
    PatchValue<long?> LimitCents = default,
    string? Color = null,
    bool? IsArchived = null);

public sealed record PayInvoiceRequest(string? Month = null);

public sealed record CreateInstallmentPurchaseRequest(
    string? Description = null,
    long? TotalAmountCents = null,
    int? InstallmentCount = null,
    string? PurchaseDate = null,
    int? PaidInstallmentsCount = null,
    long? CreditCardId = null,
    long? AccountId = null,
    long? CategoryId = null,
    string? FirstCompetenceMonth = null,
    string? Notes = null);

public sealed record AdvanceInstallmentsRequest(
    string? TargetMonth = null,
    string? Strategy = null,
    int? Count = null,
    List<long>? TransactionIds = null,
    bool? MarkAsPaid = null,
    long? DiscountCents = null);

public sealed record CreateRecurrenceRequest(
    string? Description = null,
    string? Type = null,
    long? AmountCents = null,
    string? Frequency = null,
    int? DayOfMonth = null,
    long? CategoryId = null,
    long? AccountId = null,
    long? CreditCardId = null,
    string? StartMonth = null,
    string? EndMonth = null,
    string? InitialStatus = null);

public sealed record UpdateRecurrenceRequest(
    string? Description = null,
    string? Type = null,
    long? AmountCents = null,
    string? Frequency = null,
    int? DayOfMonth = null,
    PatchValue<long?> CategoryId = default,
    PatchValue<long?> AccountId = default,
    PatchValue<long?> CreditCardId = default,
    string? StartMonth = null,
    PatchValue<string?> EndMonth = default,
    bool? IsActive = null);

public sealed record MaterializeRecurrenceRequest(string? Month = null);

public sealed record CreatePurchasePlanRequest(
    string? Name = null,
    long? EstimatedAmountCents = null,
    int? InstallmentCount = null,
    string? PlannedStartMonth = null,
    long? CreditCardId = null,
    long? CategoryId = null,
    string? Priority = null,
    bool? IsSimulated = null,
    string? Notes = null);

public sealed record UpdatePurchasePlanRequest(
    string? Name = null,
    long? EstimatedAmountCents = null,
    int? InstallmentCount = null,
    PatchValue<long?> CreditCardId = default,
    PatchValue<long?> CategoryId = default,
    string? PlannedStartMonth = null,
    string? Priority = null,
    bool? IsSimulated = null,
    string? Status = null,
    PatchValue<string?> Notes = default);

public sealed record ConvertPurchasePlanRequest(
    string? PurchaseDate = null,
    string? FirstCompetenceMonth = null);

public sealed record CreateSavingsBoxRequest(
    string? Name = null,
    long? TargetAmountCents = null,
    long? InitialAmountCents = null,
    string? TargetMonth = null,
    long? MonthlyContributionCents = null,
    bool? CreateRecurringExpense = null,
    string? Color = null,
    string? Notes = null);

public sealed record UpdateSavingsBoxRequest(
    string? Name = null,
    long? TargetAmountCents = null,
    PatchValue<string?> TargetMonth = default,
    string? Color = null,
    PatchValue<string?> Notes = default,
    bool? IsArchived = null);

public sealed record RecordSavingsBoxMovementRequest(
    string? Type = null,
    long? AmountCents = null,
    string? MovementDate = null,
    string? Notes = null,
    bool? CreateTransaction = null);

public sealed record CreateTransactionRequest(
    string? Description = null,
    string? Type = null,
    long? AmountCents = null,
    string? TransactionDate = null,
    string? Status = null,
    string? CompetenceMonth = null,
    long? CategoryId = null,
    long? AccountId = null,
    long? CreditCardId = null,
    string? Notes = null);

public sealed record UpdateTransactionRequest(
    string? Description = null,
    string? Type = null,
    long? AmountCents = null,
    string? TransactionDate = null,
    string? CompetenceMonth = null,
    string? Status = null,
    PatchValue<long?> CategoryId = default,
    PatchValue<long?> AccountId = default,
    PatchValue<long?> CreditCardId = default,
    PatchValue<string?> Notes = default,
    bool? ApplyToFuture = null);

public sealed record UpdateTransactionStatusRequest(string? Status = null);

public sealed record CsvPreviewRequest(
    string? CsvText = null,
    string? ParserId = null,
    CsvColumnMappingRequest? Mapping = null);

public sealed record CsvColumnMappingRequest(
    string? DateColumn = null,
    string? DescriptionColumn = null,
    string? AmountColumn = null,
    bool? InvertSign = null)
{
    public CsvColumnMapping ToDomain() => new(
        DateColumn ?? "",
        DescriptionColumn ?? "",
        AmountColumn ?? "",
        InvertSign ?? false);
}

public sealed record CsvCommitRowRequest(
    string? TransactionDate = null,
    string? Description = null,
    string? Type = null,
    long? AmountCents = null,
    string? Status = null,
    string? CompetenceMonth = null,
    long? CategoryId = null,
    long? AccountId = null,
    long? CreditCardId = null)
{
    public ImportCsvCommitRow ToCommand() => new(
        TransactionDate ?? "",
        Description ?? "",
        Type ?? "expense",
        AmountCents ?? 0,
        Status,
        CompetenceMonth,
        CategoryId,
        AccountId,
        CreditCardId);
}

public sealed record CsvCommitRequest(
    List<CsvCommitRowRequest>? Rows = null,
    long? DefaultCreditCardId = null,
    long? DefaultAccountId = null,
    long? DefaultCategoryId = null);

public sealed record SnapshotBackupRequest(bool? Force = null);

public sealed record CreateAnnualGoalRequest(
    int? Year = null,
    string? Title = null,
    string? Owner = null,
    string? Category = null,
    string? GoalType = null,
    double? CurrentValue = null,
    double? TargetValue = null,
    double? InitialValue = null,
    string? Unit = null,
    string? TargetDate = null,
    string? Notes = null);

public sealed record UpdateAnnualGoalRequest(
    int? Year = null,
    string? Title = null,
    string? Owner = null,
    string? Category = null,
    double? CurrentValue = null,
    double? TargetValue = null,
    PatchValue<double?> InitialValue = default,
    PatchValue<string?> Unit = default,
    PatchValue<string?> TargetDate = default,
    PatchValue<string?> Notes = default,
    bool? IsCompleted = null);

public sealed record RecordAnnualGoalCheckinRequest(
    double? Value = null,
    string? CheckinDate = null,
    string? Notes = null);
