using System.Text.RegularExpressions;
using Financeiro.Domain;

namespace Financeiro.Application;

public sealed partial class TelegramBotService
{
    private readonly ITelegramBotClient _botClient;
    private readonly TransactionService _transactionService;
    private readonly InstallmentService _installmentService;
    private readonly RecurrenceService _recurrenceService;
    private readonly OverviewService _overviewService;
    private readonly ICategoryReader _categoryReader;
    private readonly IAccountReader _accountReader;
    private readonly ICreditCardReader _creditCardReader;
    private readonly IClock _clock;
    private readonly HashSet<string> _allowedChatIds;
    private readonly int _pollingTimeoutSeconds;
    private readonly ITelegramStateRepository? _stateRepository;
    private readonly ITelegramUpdateSource _updateSource;
    private readonly Dictionary<string, (string Kind, long Id, string Description)> _lastActionByChatId = new();

    public long? NextOffset { get; private set; }

    [GeneratedRegex(@"^undo:(tx|group|rec):(\d+)$")]
    private static partial Regex UndoCallbackRegex();

    [GeneratedRegex(@"^status:tx:(\d+):(paid|pending)$")]
    private static partial Regex StatusCallbackRegex();

    [GeneratedRegex(@"^month:tx:(\d+):(\d{4}-\d{2})$")]
    private static partial Regex MonthCallbackRegex();

    [GeneratedRegex(@"^cat:tx:(\d+):(\d+)$")]
    private static partial Regex CategoryCallbackRegex();

    public TelegramBotService(
        ITelegramBotClient botClient,
        TransactionService transactionService,
        InstallmentService installmentService,
        RecurrenceService recurrenceService,
        OverviewService overviewService,
        ICategoryReader categoryReader,
        IAccountReader accountReader,
        ICreditCardReader creditCardReader,
        IClock clock,
        TelegramBotConfig config,
        ITelegramStateRepository? stateRepository = null,
        ITelegramUpdateSource? updateSource = null)
    {
        _botClient = botClient;
        _transactionService = transactionService;
        _installmentService = installmentService;
        _recurrenceService = recurrenceService;
        _overviewService = overviewService;
        _categoryReader = categoryReader;
        _accountReader = accountReader;
        _creditCardReader = creditCardReader;
        _clock = clock;
        _allowedChatIds = config.AllowedChatIds.Select(chatId => chatId.Trim()).Where(chatId => chatId.Length > 0).ToHashSet();
        _pollingTimeoutSeconds = Math.Clamp(config.PollingTimeoutSec, 5, 60);
        _stateRepository = stateRepository;
        _updateSource = updateSource ?? new DirectPollingSource(botClient);

        var lastProcessedUpdateId = _stateRepository?.GetLastUpdateId();
        if (lastProcessedUpdateId.HasValue) NextOffset = lastProcessedUpdateId.Value + 1;
    }

    public string Mode => _updateSource.Mode;
    public int AllowedChatCount => _allowedChatIds.Count;
    public TimeSpan? PollInterval => _updateSource.PollInterval;

    public async Task PollOnceAsync(CancellationToken cancellationToken)
    {
        var updates = await _updateSource.FetchUpdatesAsync(NextOffset, _pollingTimeoutSeconds, cancellationToken);
        var acknowledgedUpdateIds = new List<long>(updates.Count);

        foreach (var update in updates)
        {
            NextOffset = update.UpdateId + 1;
            try
            {
                await HandleUpdateAsync(update, cancellationToken);
            }
            catch (Exception exception)
            {
                Console.Error.WriteLine($"Erro ao processar update {update.UpdateId} do Telegram: {exception.Message}");
            }
            finally
            {
                _stateRepository?.SetLastUpdateId(update.UpdateId);
                acknowledgedUpdateIds.Add(update.UpdateId);
            }
        }

        if (acknowledgedUpdateIds.Count > 0)
            await _updateSource.AcknowledgeAsync(acknowledgedUpdateIds, cancellationToken);
    }

    public async Task HandleUpdateAsync(TelegramUpdate update, CancellationToken cancellationToken = default)
    {
        if (update.CallbackQuery is not null)
        {
            await HandleCallbackAsync(update.CallbackQuery, cancellationToken);
            return;
        }
        if (update.Message?.Text is not null)
        {
            await HandleMessageAsync(update.Message, update.UpdateId, cancellationToken);
        }
    }

    private async Task HandleMessageAsync(TelegramMessage message, long updateId, CancellationToken cancellationToken)
    {
        var chatId = message.Chat.Id.ToString();
        var messageText = (message.Text ?? "").Trim();
        if (string.IsNullOrEmpty(messageText)) return;

        if (_stateRepository?.IsMessageProcessed(chatId, message.MessageId) == true) return;

        if (_allowedChatIds.Count == 0)
        {
            await _botClient.SendMessageAsync(chatId,
                $"Bot conectado, mas nenhum chat está autorizado ainda.\n\nSeu chat_id é: {chatId}\n\nAdicione essa variável no seu .env e reinicie o servidor:\nTELEGRAM_ALLOWED_CHAT_IDS={chatId}",
                new TelegramSendOptions(ReplyToMessageId: message.MessageId), cancellationToken);
            _stateRepository?.MarkMessageProcessed(chatId, message.MessageId, updateId);
            return;
        }

        if (!_allowedChatIds.Contains(chatId))
        {
            Console.Error.WriteLine($"Mensagem ignorada de chat_id não autorizado no Telegram: {chatId}");
            return;
        }

        var command = Regex.Replace(messageText.Split(' ', StringSplitOptions.RemoveEmptyEntries)[0].ToLowerInvariant(), @"@\w+$", "");

        switch (command)
        {
            case "/start" or "/ajuda" or "/help":
                await _botClient.SendMessageAsync(chatId, TelegramMessageFormatter.BuildHelpText(), new TelegramSendOptions(ReplyToMessageId: message.MessageId), cancellationToken);
                _stateRepository?.MarkMessageProcessed(chatId, message.MessageId, updateId);
                return;
            case "/resumo":
                var overview = _overviewService.GetMonthlyOverview(_clock.CurrentMonthKey());
                await _botClient.SendMessageAsync(chatId, TelegramMessageFormatter.BuildSummaryText(overview.Month, overview.Summary), new TelegramSendOptions(ReplyToMessageId: message.MessageId), cancellationToken);
                _stateRepository?.MarkMessageProcessed(chatId, message.MessageId, updateId);
                return;
            case "/desfazer" or "/undo":
                await HandleUndoCommandAsync(chatId, message.MessageId, cancellationToken);
                _stateRepository?.MarkMessageProcessed(chatId, message.MessageId, updateId);
                return;
            default:
                await HandleQuickTransactionAsync(chatId, messageText, message, updateId, cancellationToken);
                return;
        }
    }

    private async Task HandleCallbackAsync(TelegramCallbackQuery callbackQuery, CancellationToken cancellationToken)
    {
        var chatId = callbackQuery.Message?.Chat.Id.ToString() ?? "";
        if (string.IsNullOrEmpty(chatId) || !_allowedChatIds.Contains(chatId))
        {
            await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, "Não autorizado.", cancellationToken);
            return;
        }

        var callbackData = callbackQuery.Data ?? "";

        var undoMatch = UndoCallbackRegex().Match(callbackData);
        if (undoMatch.Success)
        {
            await HandleUndoCallbackAsync(callbackQuery, chatId, undoMatch.Groups[1].Value, long.Parse(undoMatch.Groups[2].Value), cancellationToken);
            return;
        }

        var statusMatch = StatusCallbackRegex().Match(callbackData);
        if (statusMatch.Success)
        {
            await HandleStatusCallbackAsync(callbackQuery, chatId, long.Parse(statusMatch.Groups[1].Value), statusMatch.Groups[2].Value, cancellationToken);
            return;
        }

        var monthMatch = MonthCallbackRegex().Match(callbackData);
        if (monthMatch.Success)
        {
            await HandleMonthCallbackAsync(callbackQuery, chatId, long.Parse(monthMatch.Groups[1].Value), monthMatch.Groups[2].Value, cancellationToken);
            return;
        }

        var categoryMatch = CategoryCallbackRegex().Match(callbackData);
        if (categoryMatch.Success)
        {
            await HandleCategoryCallbackAsync(callbackQuery, chatId, long.Parse(categoryMatch.Groups[1].Value), long.Parse(categoryMatch.Groups[2].Value), cancellationToken);
            return;
        }

        await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, null, cancellationToken);
    }

    private async Task HandleUndoCallbackAsync(TelegramCallbackQuery callbackQuery, string chatId, string kind, long id, CancellationToken cancellationToken)
    {
        try
        {
            PerformUndo(kind, id);
            if (_lastActionByChatId.TryGetValue(chatId, out var lastAction) && lastAction.Kind == kind && lastAction.Id == id)
                _lastActionByChatId.Remove(chatId);

            await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, "Lançamento desfeito!", cancellationToken);
            if (callbackQuery.Message is not null)
                await _botClient.EditMessageTextAsync(chatId, callbackQuery.Message.MessageId, "↩️ Lançamento desfeito com sucesso.", null, cancellationToken);
        }
        catch (DomainError domainError)
        {
            await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, domainError.Message, cancellationToken);
        }
    }

    private async Task HandleStatusCallbackAsync(TelegramCallbackQuery callbackQuery, string chatId, long transactionId, string status, CancellationToken cancellationToken)
    {
        try
        {
            var updatedTransaction = _transactionService.UpdateStatus(transactionId, status);
            await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, $"Status: {(status == "paid" ? "Pago" : "Pendente")}", cancellationToken);
            if (callbackQuery.Message is not null)
            {
                var categories = _categoryReader.List();
                var nextStep = updatedTransaction.CreditCardId.HasValue ? "month" : "category";
                var keyboard = updatedTransaction.CreditCardId.HasValue
                    ? TelegramMessageFormatter.BuildMonthKeyboard(updatedTransaction)
                    : TelegramMessageFormatter.BuildCategoryKeyboard(updatedTransaction, categories);
                await _botClient.EditMessageTextAsync(chatId, callbackQuery.Message.MessageId, FormatTransactionMessage(updatedTransaction, categories, nextStep), new TelegramSendOptions(keyboard), cancellationToken);
            }
        }
        catch (DomainError domainError)
        {
            await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, domainError.Message, cancellationToken);
        }
    }

    private async Task HandleMonthCallbackAsync(TelegramCallbackQuery callbackQuery, string chatId, long transactionId, string competenceMonth, CancellationToken cancellationToken)
    {
        try
        {
            var updatedTransaction = _transactionService.Update(transactionId, new UpdateTransactionData(CompetenceMonth: competenceMonth), applyToFuture: false);
            await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, $"Fatura: {competenceMonth}", cancellationToken);
            if (callbackQuery.Message is not null)
            {
                var categories = _categoryReader.List();
                await _botClient.EditMessageTextAsync(chatId, callbackQuery.Message.MessageId, FormatTransactionMessage(updatedTransaction, categories, "category"),
                    new TelegramSendOptions(TelegramMessageFormatter.BuildCategoryKeyboard(updatedTransaction, categories)), cancellationToken);
            }
        }
        catch (DomainError domainError)
        {
            await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, domainError.Message, cancellationToken);
        }
    }

    private async Task HandleCategoryCallbackAsync(TelegramCallbackQuery callbackQuery, string chatId, long transactionId, long categoryId, CancellationToken cancellationToken)
    {
        try
        {
            var updatedTransaction = _transactionService.Update(transactionId, new UpdateTransactionData(UpdateCategoryId: true, CategoryId: categoryId), applyToFuture: false);
            var categories = _categoryReader.List();
            var categoryName = categories.FirstOrDefault(category => category.Id == categoryId)?.Name ?? "Atualizada";
            await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, $"Categoria: {categoryName}", cancellationToken);
            if (callbackQuery.Message is not null)
            {
                var monthlySummary = _overviewService.GetMonthlyOverview(updatedTransaction.CompetenceMonth).Summary;
                var messageText = $"{FormatTransactionMessage(updatedTransaction, categories, "done")}\n\n{TelegramMessageFormatter.BuildHealthSummaryText(updatedTransaction.CompetenceMonth, monthlySummary)}";
                await _botClient.EditMessageTextAsync(chatId, callbackQuery.Message.MessageId, messageText, null, cancellationToken);
            }
        }
        catch (DomainError domainError)
        {
            await _botClient.AnswerCallbackQueryAsync(callbackQuery.Id, domainError.Message, cancellationToken);
        }
    }

    private void PerformUndo(string kind, long id)
    {
        switch (kind)
        {
            case "group": _installmentService.DeleteGroup(id); break;
            case "rec": _recurrenceService.Delete(id); break;
            default: _transactionService.Delete(id); break;
        }
    }

    private async Task HandleUndoCommandAsync(string chatId, long replyToMessageId, CancellationToken cancellationToken)
    {
        if (!_lastActionByChatId.TryGetValue(chatId, out var lastAction))
        {
            await _botClient.SendMessageAsync(chatId, "Não há nenhum lançamento recente nesta sessão para desfazer.", new TelegramSendOptions(ReplyToMessageId: replyToMessageId), cancellationToken);
            return;
        }

        try
        {
            PerformUndo(lastAction.Kind, lastAction.Id);
            _lastActionByChatId.Remove(chatId);
            await _botClient.SendMessageAsync(chatId, $"↩️ Desfeito: {lastAction.Description}", new TelegramSendOptions(ReplyToMessageId: replyToMessageId), cancellationToken);
        }
        catch (DomainError domainError)
        {
            await _botClient.SendMessageAsync(chatId, $"⚠️ {domainError.Message}", new TelegramSendOptions(ReplyToMessageId: replyToMessageId), cancellationToken);
        }
    }

    private async Task HandleQuickTransactionAsync(string chatId, string messageText, TelegramMessage message, long updateId, CancellationToken cancellationToken)
    {
        var categories = _categoryReader.List();
        var accounts = _accountReader.List();
        var creditCards = _creditCardReader.List();
        var referenceDate = message.Date.HasValue ? Dates.DateKeyFromUnixSeconds(message.Date.Value) : _clock.TodayDateKey();

        try
        {
            var parsedMessage = MessageParser.Parse(messageText, new MessageParseContext(referenceDate, categories, accounts, creditCards));
            var categoryName = categories.FirstOrDefault(category => category.Id == parsedMessage.CategoryId)?.Name ?? "Sem categoria";
            var creditCard = parsedMessage.CreditCardId.HasValue ? creditCards.FirstOrDefault(card => card.Id == parsedMessage.CreditCardId.Value) : null;
            var account = parsedMessage.AccountId.HasValue ? accounts.FirstOrDefault(item => item.Id == parsedMessage.AccountId.Value) : null;

            if (parsedMessage.RecurrenceFrequency is not null)
            {
                await CreateRecurrenceFromParsedAsync(chatId, message, updateId, parsedMessage, categoryName, creditCard, account, cancellationToken);
                return;
            }

            if (parsedMessage.InstallmentCount > 1)
            {
                await CreateInstallmentFromParsedAsync(chatId, message, updateId, parsedMessage, categoryName, creditCard, account, cancellationToken);
                return;
            }

            var createdTransaction = _transactionService.Create(
                parsedMessage.Description,
                parsedMessage.Type,
                parsedMessage.AmountCents,
                parsedMessage.TransactionDate,
                parsedMessage.Status,
                categoryId: parsedMessage.CategoryId,
                accountId: parsedMessage.AccountId,
                creditCardId: parsedMessage.CreditCardId,
                source: "telegram");

            _stateRepository?.MarkMessageProcessed(chatId, message.MessageId, updateId);
            _lastActionByChatId[chatId] = ("tx", createdTransaction.Id, $"{parsedMessage.Description} ({Money.FormatCentsBrl(parsedMessage.AmountCents)})");

            await _botClient.SendMessageAsync(
                chatId,
                FormatTransactionMessage(createdTransaction, categories, "status"),
                new TelegramSendOptions(TelegramMessageFormatter.BuildStatusKeyboard(createdTransaction), message.MessageId),
                cancellationToken);
        }
        catch (DomainError domainError)
        {
            _stateRepository?.MarkMessageProcessed(chatId, message.MessageId, updateId);
            await _botClient.SendMessageAsync(chatId, $"⚠️ {domainError.Message}", new TelegramSendOptions(ReplyToMessageId: message.MessageId), cancellationToken);
        }
    }

    private async Task CreateRecurrenceFromParsedAsync(
        string chatId,
        TelegramMessage message,
        long updateId,
        ParsedQuickMessage parsedMessage,
        string categoryName,
        CreditCardRecord? creditCard,
        AccountRecord? account,
        CancellationToken cancellationToken)
    {
        var startMonth = creditCard is not null
            ? CreditCardLogic.CalculateInvoiceMonth(parsedMessage.TransactionDate, creditCard.ClosingDay)
            : Dates.MonthKeyFromDate(parsedMessage.TransactionDate);
        var dayOfMonth = int.Parse(parsedMessage.TransactionDate.Substring(8, 2));

        var createdRule = _recurrenceService.Create(
            parsedMessage.Description,
            parsedMessage.Type,
            parsedMessage.AmountCents,
            parsedMessage.RecurrenceFrequency!,
            dayOfMonth,
            parsedMessage.CategoryId,
            parsedMessage.AccountId,
            parsedMessage.CreditCardId,
            startMonth,
            null,
            parsedMessage.Status);

        _stateRepository?.MarkMessageProcessed(chatId, message.MessageId, updateId);
        var frequencyLabel = parsedMessage.RecurrenceFrequency == "yearly" ? "Anual" : "Mensal";
        _lastActionByChatId[chatId] = ("rec", createdRule.Id, $"{parsedMessage.Description} ({frequencyLabel.ToLowerInvariant()})");

        var confirmationMessage = string.Join('\n', new[]
        {
            $"🔁 Recorrência criada ({frequencyLabel})",
            $"• Descrição: {parsedMessage.Description}",
            $"• Valor: {Money.FormatCentsBrl(parsedMessage.AmountCents)}",
            $"• Categoria: {categoryName}",
            creditCard is not null ? $"• Cartão: {creditCard.Name}" : account is not null ? $"• Conta: {account.Name}" : null,
            $"• Início: {startMonth} (dia {dayOfMonth})",
            $"• Status inicial: {(parsedMessage.Status == "paid" ? "Pago" : "Pendente")}"
        }.Where(line => line is not null));

        await _botClient.SendMessageAsync(
            chatId,
            confirmationMessage,
            new TelegramSendOptions(TelegramMessageFormatter.BuildUndoKeyboard("rec", createdRule.Id), message.MessageId),
            cancellationToken);
    }

    private async Task CreateInstallmentFromParsedAsync(
        string chatId,
        TelegramMessage message,
        long updateId,
        ParsedQuickMessage parsedMessage,
        string categoryName,
        CreditCardRecord? creditCard,
        AccountRecord? account,
        CancellationToken cancellationToken)
    {
        var (group, transactions) = _installmentService.CreatePurchase(
            parsedMessage.Description,
            parsedMessage.AmountCents,
            parsedMessage.InstallmentCount,
            parsedMessage.TransactionDate,
            creditCardId: parsedMessage.CreditCardId,
            accountId: parsedMessage.AccountId,
            categoryId: parsedMessage.CategoryId,
            source: "telegram");

        _stateRepository?.MarkMessageProcessed(chatId, message.MessageId, updateId);
        _lastActionByChatId[chatId] = ("group", group.Id, $"{parsedMessage.Description} ({parsedMessage.InstallmentCount}x)");
        var firstInstallment = transactions[0];

        var confirmationMessage = string.Join('\n', new[]
        {
            $"✅ Parcelamento lançado ({parsedMessage.InstallmentCount}x)",
            $"• Descrição: {parsedMessage.Description}",
            $"• Total: {Money.FormatCentsBrl(parsedMessage.AmountCents)}",
            $"• 1ª parcela: {Money.FormatCentsBrl(firstInstallment.AmountCents)} ({firstInstallment.CompetenceMonth})",
            $"• Categoria: {categoryName}",
            creditCard is not null ? $"• Cartão: {creditCard.Name}" : account is not null ? $"• Conta: {account.Name}" : null,
            $"• Data: {TelegramMessageFormatter.FormatDateBr(parsedMessage.TransactionDate)}"
        }.Where(line => line is not null));

        await _botClient.SendMessageAsync(
            chatId,
            confirmationMessage,
            new TelegramSendOptions(TelegramMessageFormatter.BuildUndoKeyboard("group", group.Id), message.MessageId),
            cancellationToken);
    }

    private string FormatTransactionMessage(TransactionRecord transaction, IReadOnlyList<CategoryRecord> categories, string step)
    {
        var creditCardName = transaction.CreditCardId.HasValue ? _creditCardReader.FindById(transaction.CreditCardId.Value)?.Name : null;
        var accountName = transaction.AccountId.HasValue ? _accountReader.FindById(transaction.AccountId.Value)?.Name : null;
        return TelegramMessageFormatter.BuildTransactionMessage(transaction, categories, creditCardName, accountName, step);
    }

    private sealed class DirectPollingSource(ITelegramBotClient botClient) : ITelegramUpdateSource
    {
        public string Mode => "polling";
        public TimeSpan? PollInterval => null;
        public Task<List<TelegramUpdate>> FetchUpdatesAsync(long? offset, int timeoutSeconds, CancellationToken cancellationToken) =>
            botClient.GetUpdatesAsync(offset, timeoutSeconds, cancellationToken);
    }
}
