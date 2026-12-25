using Financeiro.Domain;

namespace Financeiro.Application;

public interface ICategoryReader
{
    List<CategoryRecord> List();
    CategoryRecord? FindById(long id);
    int Count();
}

public interface ICategoryRepository : ICategoryReader
{
    CategoryRecord Create(string name, string type, string color, bool isDefault = false);
    CategoryRecord? Update(long id, string? name, string? type, string? color);
    bool Delete(long id);
}

public interface IAccountReader
{
    List<AccountRecord> List(bool includeArchived = false);
    AccountRecord? FindById(long id);
}

public interface IAccountRepository : IAccountReader
{
    AccountRecord Create(string name, string type, string color);
    AccountRecord? Update(long id, string? name, string? type, string? color, bool? isArchived);
    bool Delete(long id);
}

public interface ICreditCardReader
{
    List<CreditCardRecord> List(bool includeArchived = false);
    CreditCardRecord? FindById(long id);
}

public interface ICreditCardRepository : ICreditCardReader
{
    CreditCardRecord Create(string name, int closingDay, int dueDay, long? limitCents, string color);
    CreditCardRecord? Update(long id, string? name, int? closingDay, int? dueDay, long? limitCents, bool updateLimit, string? color, bool? isArchived);
    bool Delete(long id);
}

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

public sealed record RecurringRulePatch(
    string? Description = null,
    string? Type = null,
    long? AmountCents = null,
    string? Frequency = null,
    int? DayOfMonth = null,
    bool UpdateCategoryId = false,
    long? CategoryId = null,
    bool UpdateAccountId = false,
    long? AccountId = null,
    bool UpdateCreditCardId = false,
    long? CreditCardId = null,
    string? StartMonth = null,
    bool UpdateEndMonth = false,
    string? EndMonth = null,
    bool? IsActive = null);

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

public interface IInstallmentRepository
{
    List<InstallmentGroupRecord> ListGroups();
    (InstallmentGroupRecord Group, List<TransactionRecord> Transactions) CreateGroupWithTransactions(
        string description,
        long totalAmountCents,
        int installmentCount,
        long? creditCardId,
        long? categoryId,
        string purchaseDate,
        string firstCompetenceMonth,
        IReadOnlyList<CreateTransactionData> transactionDrafts);
    bool DeleteGroup(long id);
}

public interface IRecurrenceSkipReader
{
    bool IsSkipped(long ruleId, string competenceMonth);
}

public interface IRecurrenceSkipRecorder
{
    void MarkSkipped(long ruleId, string competenceMonth);
}

public interface IRecurrenceRepository : IRecurrenceSkipReader, IRecurrenceSkipRecorder
{
    List<RecurringRuleRecord> List();
    RecurringRuleRecord? FindById(long id);
    RecurringRuleRecord Create(
        string description,
        string type,
        long amountCents,
        string frequency,
        int dayOfMonth,
        long? categoryId,
        long? accountId,
        long? creditCardId,
        string startMonth,
        string? endMonth);
    RecurringRuleRecord? Update(long id, RecurringRulePatch patch);
    bool Delete(long id);
}

public interface IPurchasePlanRepository
{
    List<PurchasePlanRecord> List();
    PurchasePlanRecord? FindById(long id);
    PurchasePlanRecord Create(
        string name,
        long estimatedAmountCents,
        int installmentCount,
        long? creditCardId,
        long? categoryId,
        string plannedStartMonth,
        string priority,
        bool isSimulated,
        string? notes);
    PurchasePlanRecord? Update(
        long id,
        string? name,
        long? estimatedAmountCents,
        int? installmentCount,
        bool updateCard,
        long? creditCardId,
        bool updateCategory,
        long? categoryId,
        string? plannedStartMonth,
        string? priority,
        bool? isSimulated,
        string? status,
        bool updateNotes,
        string? notes);
    bool Delete(long id);
}

public interface ISavingsBoxRepository
{
    List<SavingsBoxRecord> List(bool includeArchived = false);
    SavingsBoxRecord? FindById(long id);
    List<SavingsBoxMovementRecord> ListMovements(long boxId);
    SavingsBoxRecord Create(
        string name,
        long targetAmountCents,
        long currentAmountCents,
        string? targetMonth,
        string color,
        string? notes,
        (string Type, long AmountCents, string MovementDate, string? Notes)? initialMovement);
    SavingsBoxRecord? Update(
        long id,
        string? name,
        long? targetAmountCents,
        bool updateTargetMonth,
        string? targetMonth,
        string? color,
        bool updateNotes,
        string? notes,
        bool? isArchived);
    (SavingsBoxRecord Box, SavingsBoxMovementRecord Movement) RecordMovementAtomic(
        long boxId,
        string type,
        long amountCents,
        string movementDate,
        string? notes,
        long nextBalanceCents);
    bool Delete(long id);
}

public interface IOverviewMetricsReader
{
    int CountCreditCards();
    int CountPurchasePlans();
}

public interface IBackupProvider
{
    Task BackupToFileAsync(string destinationPath, CancellationToken ct = default);
}

public interface ITelegramStateRepository
{
    long? GetLastUpdateId();
    void SetLastUpdateId(long updateId);
    bool IsMessageProcessed(string chatId, long messageId);
    void MarkMessageProcessed(string chatId, long messageId, long updateId);
}

public sealed record TelegramInlineButton(string Text, string CallbackData);

public sealed record TelegramInlineKeyboard(List<List<TelegramInlineButton>> InlineKeyboard);

public sealed record TelegramChat(long Id);

public sealed record TelegramMessage(long MessageId, TelegramChat Chat, long? Date, string? Text);

public sealed record TelegramCallbackQuery(string Id, string? Data, TelegramMessage? Message);

public sealed record TelegramUpdate(long UpdateId, TelegramMessage? Message, TelegramCallbackQuery? CallbackQuery);

public sealed record TelegramSendOptions(TelegramInlineKeyboard? ReplyMarkup = null, long? ReplyToMessageId = null);

public interface ITelegramBotClient
{
    Task<List<TelegramUpdate>> GetUpdatesAsync(long? offset, int timeoutSec, CancellationToken ct);
    Task<long> SendMessageAsync(string chatId, string text, TelegramSendOptions? options, CancellationToken ct);
    Task AnswerCallbackQueryAsync(string callbackQueryId, string? text, CancellationToken ct);
    Task EditMessageTextAsync(string chatId, long messageId, string text, TelegramSendOptions? options, CancellationToken ct);
}

public interface ITelegramUpdateSource
{
    string Mode { get; }
    TimeSpan? PollInterval { get; }
    Task<List<TelegramUpdate>> FetchUpdatesAsync(long? offset, int timeoutSec, CancellationToken ct);
    Task AcknowledgeAsync(IReadOnlyList<long> updateIds, CancellationToken ct) => Task.CompletedTask;
}
