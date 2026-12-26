using Financeiro.Application;
using Microsoft.EntityFrameworkCore;

namespace Financeiro.Infrastructure;

public sealed class SqliteTelegramStateRepository(FinanceiroDbContext dbContext) : ITelegramStateRepository
{
    private const string LastUpdateKey = "last_update_id";

    public long? GetLastUpdateId()
    {
        var stateRow = dbContext.TelegramState.AsNoTracking().FirstOrDefault(state => state.Key == LastUpdateKey);
        return stateRow is not null && long.TryParse(stateRow.Value, out var updateId) ? updateId : null;
    }

    public void SetLastUpdateId(long updateId)
    {
        var updatedAt = DateTimeOffset.UtcNow.ToString("O");
        var stateRow = dbContext.TelegramState.FirstOrDefault(state => state.Key == LastUpdateKey);
        if (stateRow is null)
        {
            dbContext.TelegramState.Add(new TelegramStateEntity
            {
                Key = LastUpdateKey,
                Value = updateId.ToString(),
                UpdatedAt = updatedAt
            });
        }
        else
        {
            stateRow.Value = updateId.ToString();
            stateRow.UpdatedAt = updatedAt;
        }
        dbContext.SaveChanges();
    }

    public bool IsMessageProcessed(string chatId, long messageId) =>
        dbContext.TelegramProcessedMessages.AsNoTracking()
            .Any(message => message.ChatId == chatId && message.MessageId == messageId);

    public void MarkMessageProcessed(string chatId, long messageId, long updateId)
    {
        if (IsMessageProcessed(chatId, messageId)) return;
        dbContext.TelegramProcessedMessages.Add(new TelegramProcessedMessageEntity
        {
            ChatId = chatId,
            MessageId = messageId,
            UpdateId = updateId,
            CreatedAt = DateTimeOffset.UtcNow.ToString("O")
        });
        dbContext.SaveChanges();
    }
}
