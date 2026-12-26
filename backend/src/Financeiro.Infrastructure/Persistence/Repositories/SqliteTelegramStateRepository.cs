using Financeiro.Application;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteTelegramStateRepository(FinanceiroDbContext db) : ITelegramStateRepository
{
    private const string LastUpdateKey = "last_update_id";

    public long? GetLastUpdateId()
    {
        var row = db.TelegramState.AsNoTracking().FirstOrDefault(s => s.Key == LastUpdateKey);
        return row is not null && long.TryParse(row.Value, out var val) ? val : null;
    }

    public void SetLastUpdateId(long updateId)
    {
        var now = DateTimeOffset.UtcNow.ToString("O");
        var row = db.TelegramState.FirstOrDefault(s => s.Key == LastUpdateKey);
        if (row is null)
            db.TelegramState.Add(new TelegramStateEntity { Key = LastUpdateKey, Value = updateId.ToString(), UpdatedAt = now });
        else
        {
            row.Value = updateId.ToString();
            row.UpdatedAt = now;
        }
        db.SaveChanges();
    }

    public bool IsMessageProcessed(string chatId, long messageId) =>
        db.TelegramProcessedMessages.AsNoTracking().Any(m => m.ChatId == chatId && m.MessageId == messageId);

    public void MarkMessageProcessed(string chatId, long messageId, long updateId)
    {
        if (IsMessageProcessed(chatId, messageId)) return;
        db.TelegramProcessedMessages.Add(new TelegramProcessedMessageEntity
        {
            ChatId = chatId,
            MessageId = messageId,
            UpdateId = updateId,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        });
        db.SaveChanges();
    }
}
