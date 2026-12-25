using System.Text.RegularExpressions;
using Financeiro.Domain;

namespace Financeiro.Application;

public sealed record TelegramBotConfig(
    IReadOnlyList<string> AllowedChatIds,
    int PollingTimeoutSec = 30);

public sealed partial class TelegramBotService
{
    private readonly ITelegramBotClient _client;
    private readonly TransactionService _txService;
    private readonly InstallmentService _instService;
    private readonly RecurrenceService _recService;
    private readonly OverviewService _overviewService;
    private readonly ICategoryReader _categoryReader;
    private readonly IAccountReader _accountReader;
    private readonly ICreditCardReader _cardReader;
    private readonly IClock _clock;
    private readonly HashSet<string> _allowedChatIds;
    private readonly int _pollingTimeoutSec;
    private readonly ITelegramStateRepository? _stateRepo;
    private readonly ITelegramUpdateSource _updateSource;
    private readonly Dictionary<string, (string Kind, long Id, string Description)> _lastAction = new();

    public long? NextOffset { get; private set; }

    [GeneratedRegex(@"^undo:(tx|group|rec):(\d+)$")]
    private static partial Regex UndoRegex();

    [GeneratedRegex(@"^status:tx:(\d+):(paid|pending)$")]
    private static partial Regex StatusRegex();

    [GeneratedRegex(@"^month:tx:(\d+):(\d{4}-\d{2})$")]
    private static partial Regex MonthRegex();

    [GeneratedRegex(@"^cat:tx:(\d+):(\d+)$")]
    private static partial Regex CategoryRegex();

    public TelegramBotService(
        ITelegramBotClient client,
        TransactionService txService,
        InstallmentService instService,
        RecurrenceService recService,
        OverviewService overviewService,
        ICategoryReader categoryReader,
        IAccountReader accountReader,
        ICreditCardReader cardReader,
        IClock clock,
        TelegramBotConfig config,
        ITelegramStateRepository? stateRepo = null,
        ITelegramUpdateSource? updateSource = null)
    {
        _client = client;
        _txService = txService;
        _instService = instService;
        _recService = recService;
        _overviewService = overviewService;
        _categoryReader = categoryReader;
        _accountReader = accountReader;
        _cardReader = cardReader;
        _clock = clock;
        _allowedChatIds = config.AllowedChatIds.Select(x => x.Trim()).Where(x => x.Length > 0).ToHashSet();
        _pollingTimeoutSec = Math.Clamp(config.PollingTimeoutSec, 5, 60);
        _stateRepo = stateRepo;
        _updateSource = updateSource ?? new DirectPollingSource(client);

        var persisted = _stateRepo?.GetLastUpdateId();
        if (persisted.HasValue) NextOffset = persisted.Value + 1;
    }

    public string Mode => _updateSource.Mode;
    public int AllowedChatCount => _allowedChatIds.Count;
    public TimeSpan? PollInterval => _updateSource.PollInterval;

    public async Task PollOnceAsync(CancellationToken ct)
    {
        var updates = await _updateSource.FetchUpdatesAsync(NextOffset, _pollingTimeoutSec, ct);
        var ackIds = new List<long>(updates.Count);

        foreach (var update in updates)
        {
            NextOffset = update.UpdateId + 1;
            try
            {
                await HandleUpdateAsync(update, ct);
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"Erro ao processar update {update.UpdateId} do Telegram: {ex.Message}");
            }
            finally
            {
                _stateRepo?.SetLastUpdateId(update.UpdateId);
                ackIds.Add(update.UpdateId);
            }
        }

        if (ackIds.Count > 0)
            await _updateSource.AcknowledgeAsync(ackIds, ct);
    }

    public async Task HandleUpdateAsync(TelegramUpdate update, CancellationToken ct = default)
    {
        if (update.CallbackQuery is not null)
        {
            await HandleCallbackAsync(update.CallbackQuery, ct);
            return;
        }
        if (update.Message?.Text is not null)
        {
            await HandleMessageAsync(update.Message, update.UpdateId, ct);
        }
    }

    private async Task HandleMessageAsync(TelegramMessage message, long updateId, CancellationToken ct)
    {
        var chatId = message.Chat.Id.ToString();
        var text = (message.Text ?? "").Trim();
        if (string.IsNullOrEmpty(text)) return;

        if (_stateRepo?.IsMessageProcessed(chatId, message.MessageId) == true) return;

        if (_allowedChatIds.Count == 0)
        {
            await _client.SendMessageAsync(chatId,
                $"Bot conectado, mas nenhum chat está autorizado ainda.\n\nSeu chat_id é: {chatId}\n\nAdicione essa variável no seu .env e reinicie o servidor:\nTELEGRAM_ALLOWED_CHAT_IDS={chatId}",
                new TelegramSendOptions(ReplyToMessageId: message.MessageId), ct);
            _stateRepo?.MarkMessageProcessed(chatId, message.MessageId, updateId);
            return;
        }

        if (!_allowedChatIds.Contains(chatId))
        {
            Console.Error.WriteLine($"Mensagem ignorada de chat_id não autorizado no Telegram: {chatId}");
            return;
        }

        var command = Regex.Replace(text.Split(' ', StringSplitOptions.RemoveEmptyEntries)[0].ToLowerInvariant(), @"@\w+$", "");

        if (command is "/start" or "/ajuda" or "/help")
        {
            await _client.SendMessageAsync(chatId, BuildHelpText(), new TelegramSendOptions(ReplyToMessageId: message.MessageId), ct);
            _stateRepo?.MarkMessageProcessed(chatId, message.MessageId, updateId);
            return;
        }
        if (command == "/resumo")
        {
            await HandleSummaryAsync(chatId, message.MessageId, ct);
            _stateRepo?.MarkMessageProcessed(chatId, message.MessageId, updateId);
            return;
        }
        if (command is "/desfazer" or "/undo")
        {
            await HandleUndoCommandAsync(chatId, message.MessageId, ct);
            _stateRepo?.MarkMessageProcessed(chatId, message.MessageId, updateId);
            return;
        }

        await HandleQuickTransactionAsync(chatId, text, message, updateId, ct);
    }

    private async Task HandleCallbackAsync(TelegramCallbackQuery query, CancellationToken ct)
    {
        var chatId = query.Message?.Chat.Id.ToString() ?? "";
        if (string.IsNullOrEmpty(chatId) || !_allowedChatIds.Contains(chatId))
        {
            await _client.AnswerCallbackQueryAsync(query.Id, "Não autorizado.", ct);
            return;
        }

        var data = query.Data ?? "";
        var undo = UndoRegex().Match(data);
        if (undo.Success)
        {
            await HandleUndoCallbackAsync(query, chatId, undo.Groups[1].Value, long.Parse(undo.Groups[2].Value), ct);
            return;
        }

        var status = StatusRegex().Match(data);
        if (status.Success)
        {
            await HandleStatusCallbackAsync(query, chatId, long.Parse(status.Groups[1].Value), status.Groups[2].Value, ct);
            return;
        }

        var month = MonthRegex().Match(data);
        if (month.Success)
        {
            await HandleMonthCallbackAsync(query, chatId, long.Parse(month.Groups[1].Value), month.Groups[2].Value, ct);
            return;
        }

        var cat = CategoryRegex().Match(data);
        if (cat.Success)
        {
            await HandleCategoryCallbackAsync(query, chatId, long.Parse(cat.Groups[1].Value), long.Parse(cat.Groups[2].Value), ct);
            return;
        }

        await _client.AnswerCallbackQueryAsync(query.Id, null, ct);
    }

    private async Task HandleUndoCallbackAsync(TelegramCallbackQuery query, string chatId, string kind, long id, CancellationToken ct)
    {
        try
        {
            PerformUndo(kind, id);
            if (_lastAction.TryGetValue(chatId, out var last) && last.Kind == kind && last.Id == id)
                _lastAction.Remove(chatId);

            await _client.AnswerCallbackQueryAsync(query.Id, "Lançamento desfeito!", ct);
            if (query.Message is not null)
                await _client.EditMessageTextAsync(chatId, query.Message.MessageId, "↩️ Lançamento desfeito com sucesso.", null, ct);
        }
        catch (DomainError ex)
        {
            await _client.AnswerCallbackQueryAsync(query.Id, ex.Message, ct);
        }
    }

    private async Task HandleStatusCallbackAsync(TelegramCallbackQuery query, string chatId, long txId, string status, CancellationToken ct)
    {
        try
        {
            var updated = _txService.UpdateStatus(txId, status);
            await _client.AnswerCallbackQueryAsync(query.Id, $"Status: {(status == "paid" ? "Pago" : "Pendente")}", ct);
            if (query.Message is not null)
            {
                var cats = _categoryReader.List();
                if (updated.CreditCardId.HasValue)
                {
                    await _client.EditMessageTextAsync(chatId, query.Message.MessageId, BuildTxMessage(updated, cats, "month"), new TelegramSendOptions(BuildMonthKeyboard(updated)), ct);
                    return;
                }
                await _client.EditMessageTextAsync(chatId, query.Message.MessageId, BuildTxMessage(updated, cats, "category"), new TelegramSendOptions(BuildCategoryKeyboard(updated, cats)), ct);
            }
        }
        catch (DomainError ex)
        {
            await _client.AnswerCallbackQueryAsync(query.Id, ex.Message, ct);
        }
    }

    private async Task HandleMonthCallbackAsync(TelegramCallbackQuery query, string chatId, long txId, string competenceMonth, CancellationToken ct)
    {
        try
        {
            var updated = _txService.Update(txId, new UpdateTransactionData(CompetenceMonth: competenceMonth), applyToFuture: false);
            await _client.AnswerCallbackQueryAsync(query.Id, $"Fatura: {competenceMonth}", ct);
            if (query.Message is not null)
            {
                var cats = _categoryReader.List();
                await _client.EditMessageTextAsync(chatId, query.Message.MessageId, BuildTxMessage(updated, cats, "category"), new TelegramSendOptions(BuildCategoryKeyboard(updated, cats)), ct);
            }
        }
        catch (DomainError ex)
        {
            await _client.AnswerCallbackQueryAsync(query.Id, ex.Message, ct);
        }
    }

    private async Task HandleCategoryCallbackAsync(TelegramCallbackQuery query, string chatId, long txId, long categoryId, CancellationToken ct)
    {
        try
        {
            var updated = _txService.Update(txId, new UpdateTransactionData(UpdateCategoryId: true, CategoryId: categoryId), applyToFuture: false);
            var cats = _categoryReader.List();
            var catName = cats.FirstOrDefault(c => c.Id == categoryId)?.Name ?? "Atualizada";
            await _client.AnswerCallbackQueryAsync(query.Id, $"Categoria: {catName}", ct);
            if (query.Message is not null)
            {
                var text = $"{BuildTxMessage(updated, cats, "done")}\n\n{BuildHealthSummary(updated.CompetenceMonth)}";
                await _client.EditMessageTextAsync(chatId, query.Message.MessageId, text, null, ct);
            }
        }
        catch (DomainError ex)
        {
            await _client.AnswerCallbackQueryAsync(query.Id, ex.Message, ct);
        }
    }

    private void PerformUndo(string kind, long id)
    {
        switch (kind)
        {
            case "group": _instService.DeleteGroup(id); break;
            case "rec": _recService.Delete(id); break;
            default: _txService.Delete(id); break;
        }
    }

    private async Task HandleUndoCommandAsync(string chatId, long replyToMessageId, CancellationToken ct)
    {
        if (!_lastAction.TryGetValue(chatId, out var last))
        {
            await _client.SendMessageAsync(chatId, "Não há nenhum lançamento recente nesta sessão para desfazer.", new TelegramSendOptions(ReplyToMessageId: replyToMessageId), ct);
            return;
        }
        try
        {
            PerformUndo(last.Kind, last.Id);
            _lastAction.Remove(chatId);
            await _client.SendMessageAsync(chatId, $"↩️ Desfeito: {last.Description}", new TelegramSendOptions(ReplyToMessageId: replyToMessageId), ct);
        }
        catch (DomainError ex)
        {
            await _client.SendMessageAsync(chatId, $"⚠️ {ex.Message}", new TelegramSendOptions(ReplyToMessageId: replyToMessageId), ct);
        }
    }

    private async Task HandleSummaryAsync(string chatId, long replyToMessageId, CancellationToken ct)
    {
        var overview = _overviewService.GetMonthlyOverview(_clock.CurrentMonthKey());
        var s = overview.Summary;
        var text = string.Join('\n',
            $"📊 Resumo de {overview.Month}",
            "",
            "Realizado (pago/recebido):",
            $"• Entradas: {Money.FormatCentsBrl(s.RealizedIncomeCents)}",
            $"• Saídas: {Money.FormatCentsBrl(s.RealizedExpenseCents)}",
            $"• Sobra: {Money.FormatCentsBrl(s.RealizedBalanceCents)}",
            "",
            "Projetado (inclui pendentes):",
            $"• Entradas: {Money.FormatCentsBrl(s.ProjectedIncomeCents)}",
            $"• Saídas: {Money.FormatCentsBrl(s.ProjectedExpenseCents)}",
            $"• Sobra: {Money.FormatCentsBrl(s.ProjectedBalanceCents)}");
        await _client.SendMessageAsync(chatId, text, new TelegramSendOptions(ReplyToMessageId: replyToMessageId), ct);
    }

    private async Task HandleQuickTransactionAsync(string chatId, string text, TelegramMessage message, long updateId, CancellationToken ct)
    {
        var categories = _categoryReader.List();
        var accounts = _accountReader.List();
        var cards = _cardReader.List();
        var refDate = message.Date.HasValue ? Dates.DateKeyFromUnixSeconds(message.Date.Value) : _clock.TodayDateKey();

        try
        {
            var parsed = MessageParser.Parse(text, new MessageParseContext(refDate, categories, accounts, cards));
            var catName = categories.FirstOrDefault(c => c.Id == parsed.CategoryId)?.Name ?? "Sem categoria";
            var card = parsed.CreditCardId.HasValue ? cards.FirstOrDefault(c => c.Id == parsed.CreditCardId.Value) : null;
            var acc = parsed.AccountId.HasValue ? accounts.FirstOrDefault(a => a.Id == parsed.AccountId.Value) : null;

            if (parsed.RecurrenceFrequency is not null)
            {
                var startMonth = card is not null
                    ? CreditCardLogic.CalculateInvoiceMonth(parsed.TransactionDate, card.ClosingDay)
                    : Dates.MonthKeyFromDate(parsed.TransactionDate);
                var dayOfMonth = int.Parse(parsed.TransactionDate.Substring(8, 2));

                var rule = _recService.Create(
                    parsed.Description, parsed.Type, parsed.AmountCents, parsed.RecurrenceFrequency,
                    dayOfMonth, parsed.CategoryId, parsed.AccountId, parsed.CreditCardId, startMonth, null, parsed.Status);

                _stateRepo?.MarkMessageProcessed(chatId, message.MessageId, updateId);
                var freqLabel = parsed.RecurrenceFrequency == "yearly" ? "Anual" : "Mensal";
                _lastAction[chatId] = ("rec", rule.Id, $"{parsed.Description} ({freqLabel.ToLowerInvariant()})");

                var msg = string.Join('\n', new[]
                {
                    $"🔁 Recorrência criada ({freqLabel})",
                    $"• Descrição: {parsed.Description}",
                    $"• Valor: {Money.FormatCentsBrl(parsed.AmountCents)}",
                    $"• Categoria: {catName}",
                    card is not null ? $"• Cartão: {card.Name}" : acc is not null ? $"• Conta: {acc.Name}" : null,
                    $"• Início: {startMonth} (dia {dayOfMonth})",
                    $"• Status inicial: {(parsed.Status == "paid" ? "Pago" : "Pendente")}"
                }.Where(l => l is not null));

                await _client.SendMessageAsync(chatId, msg, new TelegramSendOptions(
                    new TelegramInlineKeyboard([[new TelegramInlineButton("↩️ Desfazer", $"undo:rec:{rule.Id}")]]),
                    message.MessageId), ct);
                return;
            }

            if (parsed.InstallmentCount > 1)
            {
                var (group, txs) = _instService.CreatePurchase(
                    parsed.Description, parsed.AmountCents, parsed.InstallmentCount, parsed.TransactionDate,
                    creditCardId: parsed.CreditCardId, accountId: parsed.AccountId, categoryId: parsed.CategoryId, source: "telegram");

                _stateRepo?.MarkMessageProcessed(chatId, message.MessageId, updateId);
                _lastAction[chatId] = ("group", group.Id, $"{parsed.Description} ({parsed.InstallmentCount}x)");
                var first = txs[0];

                var msg = string.Join('\n', new[]
                {
                    $"✅ Parcelamento lançado ({parsed.InstallmentCount}x)",
                    $"• Descrição: {parsed.Description}",
                    $"• Total: {Money.FormatCentsBrl(parsed.AmountCents)}",
                    $"• 1ª parcela: {Money.FormatCentsBrl(first.AmountCents)} ({first.CompetenceMonth})",
                    $"• Categoria: {catName}",
                    card is not null ? $"• Cartão: {card.Name}" : acc is not null ? $"• Conta: {acc.Name}" : null,
                    $"• Data: {FormatDateBr(parsed.TransactionDate)}"
                }.Where(l => l is not null));

                await _client.SendMessageAsync(chatId, msg, new TelegramSendOptions(
                    new TelegramInlineKeyboard([[new TelegramInlineButton("↩️ Desfazer", $"undo:group:{group.Id}")]]),
                    message.MessageId), ct);
                return;
            }

            var created = _txService.Create(
                parsed.Description, parsed.Type, parsed.AmountCents, parsed.TransactionDate, parsed.Status,
                categoryId: parsed.CategoryId, accountId: parsed.AccountId, creditCardId: parsed.CreditCardId, source: "telegram");

            _stateRepo?.MarkMessageProcessed(chatId, message.MessageId, updateId);
            _lastAction[chatId] = ("tx", created.Id, $"{parsed.Description} ({Money.FormatCentsBrl(parsed.AmountCents)})");

            await _client.SendMessageAsync(chatId, BuildTxMessage(created, categories, "status"),
                new TelegramSendOptions(BuildStatusKeyboard(created), message.MessageId), ct);
        }
        catch (DomainError ex)
        {
            _stateRepo?.MarkMessageProcessed(chatId, message.MessageId, updateId);
            await _client.SendMessageAsync(chatId, $"⚠️ {ex.Message}", new TelegramSendOptions(ReplyToMessageId: message.MessageId), ct);
        }
    }

    private string BuildTxMessage(TransactionRecord tx, List<CategoryRecord> categories, string step)
    {
        var catName = categories.FirstOrDefault(c => c.Id == tx.CategoryId)?.Name ?? "Sem categoria";
        var cardName = tx.CreditCardId.HasValue ? _cardReader.FindById(tx.CreditCardId.Value)?.Name : null;
        var accName = tx.AccountId.HasValue ? _accountReader.FindById(tx.AccountId.Value)?.Name : null;
        var label = tx.Type == "income" ? "Entrada lançada" : "Despesa lançada";
        var statusLabel = tx.Status == "paid" ? "Pago" : "Pendente";

        string? prompt = step switch
        {
            "status" => tx.Type == "expense" ? "Foi pago ou não?" : "Já foi recebido?",
            "month" => "Em qual fatura entra (esse mês ou mês que vem)?",
            "category" => "Agora escolha a categoria:",
            _ => null
        };

        var lines = new List<string?>
        {
            $"✅ {label}",
            $"• Descrição: {tx.Description}",
            $"• Valor: {Money.FormatCentsBrl(tx.AmountCents)}",
            $"• Categoria: {catName}",
            cardName is not null ? $"• Cartão: {cardName}" : accName is not null ? $"• Conta: {accName}" : null,
            $"• Data: {FormatDateBr(tx.TransactionDate)} (comp. {tx.CompetenceMonth})",
            $"• Status: {statusLabel}"
        };

        if (prompt is not null)
        {
            lines.Add("");
            lines.Add(prompt);
        }
        return string.Join('\n', lines.Where(l => l is not null));
    }

    private static TelegramInlineKeyboard BuildStatusKeyboard(TransactionRecord tx) => new([
        [
            new TelegramInlineButton("✅ Pago", $"status:tx:{tx.Id}:paid"),
            new TelegramInlineButton("⏳ Pendente", $"status:tx:{tx.Id}:pending")
        ],
        [new TelegramInlineButton("↩️ Desfazer", $"undo:tx:{tx.Id}")]
    ]);

    private static TelegramInlineKeyboard BuildMonthKeyboard(TransactionRecord tx)
    {
        var thisMonth = Dates.MonthKeyFromDate(tx.TransactionDate);
        var nextMonth = Dates.AddMonths(thisMonth, 1);
        return new([
            [
                new TelegramInlineButton($"{(tx.CompetenceMonth == thisMonth ? "✓ " : "")}📅 Esse mês ({thisMonth})", $"month:tx:{tx.Id}:{thisMonth}"),
                new TelegramInlineButton($"{(tx.CompetenceMonth == nextMonth ? "✓ " : "")}➡️ Mês que vem ({nextMonth})", $"month:tx:{tx.Id}:{nextMonth}")
            ],
            [new TelegramInlineButton("↩️ Desfazer", $"undo:tx:{tx.Id}")]
        ]);
    }

    private static TelegramInlineKeyboard BuildCategoryKeyboard(TransactionRecord tx, List<CategoryRecord> categories)
    {
        var compatible = categories.Where(c => c.Type == "both" || c.Type == tx.Type).ToList();
        var rows = new List<List<TelegramInlineButton>>();
        for (var i = 0; i < compatible.Count; i += 2)
        {
            rows.Add(compatible.Skip(i).Take(2)
                .Select(c => new TelegramInlineButton($"{(tx.CategoryId == c.Id ? "✓ " : "")}{c.Name}", $"cat:tx:{tx.Id}:{c.Id}"))
                .ToList());
        }
        rows.Add([new TelegramInlineButton("↩️ Desfazer", $"undo:tx:{tx.Id}")]);
        return new(rows);
    }

    private string BuildHealthSummary(string month)
    {
        var s = _overviewService.GetMonthlyOverview(month).Summary;
        var health = s.ProjectedBalanceCents < 0
            ? "🔴 Alerta: projeção do mês está no negativo."
            : s.ProjectedIncomeCents > 0 && (double)s.ProjectedBalanceCents / s.ProjectedIncomeCents >= 0.2
                ? "🟢 Saudável: boa folga projetada no mês."
                : "🟡 Atenção: margem apertada no mês.";

        return string.Join('\n',
            $"🩺 Saúde financeira ({month})",
            health,
            $"• Sobra realizada: {Money.FormatCentsBrl(s.RealizedBalanceCents)}",
            $"• Sobra projetada: {Money.FormatCentsBrl(s.ProjectedBalanceCents)}",
            $"• Saídas projetadas: {Money.FormatCentsBrl(s.ProjectedExpenseCents)}",
            "",
            "Se precisar remover, use /desfazer.");
    }

    private static string FormatDateBr(string dateKey) =>
        $"{dateKey.Substring(8, 2)}/{dateKey.Substring(5, 2)}/{dateKey[..4]}";

    private static string BuildHelpText() => string.Join('\n',
        "💸 Controle Financeiro — Bot Local",
        "",
        "Envie uma mensagem curta para registrar um lançamento:",
        "• almoço 35,90",
        "• uber 24,50 nubank",
        "• notebook 3000 10x inter",
        "• netflix 55,90 mensal nubank",
        "• seguro 1200 anual",
        "• recebi salário 5000",
        "• mercado ontem 182,40",
        "• aluguel 1500 pendente",
        "• farmácia 48,90 12/12",
        "",
        "Comandos:",
        "/resumo — entradas, saídas e sobra do mês atual",
        "/desfazer — remove o último lançamento enviado",
        "/ajuda — exibe esta mensagem");

    private sealed class DirectPollingSource(ITelegramBotClient client) : ITelegramUpdateSource
    {
        public string Mode => "polling";
        public TimeSpan? PollInterval => null;
        public Task<List<TelegramUpdate>> FetchUpdatesAsync(long? offset, int timeoutSec, CancellationToken ct) =>
            client.GetUpdatesAsync(offset, timeoutSec, ct);
    }
}
