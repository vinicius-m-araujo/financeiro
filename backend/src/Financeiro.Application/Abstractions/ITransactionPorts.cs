using Financeiro.Domain;

namespace Financeiro.Application;

public sealed record TransactionFilter(
    string Month,
    string? Type = null,
    string? Status = null,
    long? CategoryId = null,
    long? AccountId = null,
    long? CreditCardId = null);

public sealed record CreateTransactionData(
    string Description,
    string Type,
    long AmountCents,
    string TransactionDate,
    string CompetenceMonth,
    string Status,
    long? CategoryId = null,
    long? AccountId = null,
    long? CreditCardId = null,
    long? InstallmentGroupId = null,
    int? InstallmentNumber = null,
    long? RecurringRuleId = null,
    string Source = "manual",
    string? Notes = null);

public sealed record UpdateTransactionData(
    string? Description = null,
    string? Type = null,
    long? AmountCents = null,
    string? TransactionDate = null,
    string? CompetenceMonth = null,
    string? Status = null,
    bool UpdateCategoryId = false,
    long? CategoryId = null,
    bool UpdateAccountId = false,
    long? AccountId = null,
    bool UpdateCreditCardId = false,
    long? CreditCardId = null,
    bool UpdateNotes = false,
    string? Notes = null);

public interface ITransactionReader
{
    List<TransactionRecord> ListByFilter(TransactionFilter filter);
    List<TransactionRecord> ListByMonthRange(string startMonth, string endMonth);
    TransactionRecord? FindById(long id);
    TransactionRecord? FindByRecurringRuleAndMonth(long ruleId, string month);
}

public interface ITransactionRepository : ITransactionReader
{
    TransactionRecord Create(CreateTransactionData data);
    List<TransactionRecord> CreateMany(IReadOnlyList<CreateTransactionData> data);
    TransactionRecord? Update(long id, UpdateTransactionData patch);
    TransactionRecord? UpdateStatus(long id, string status);
    int UpdatePendingByRecurringRule(long ruleId, string fromMonth, RecurringRulePatch patch);
    bool Delete(long id);
    int MarkCardInvoicePaid(long creditCardId, string month);
}
