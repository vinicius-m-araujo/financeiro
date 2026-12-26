namespace Financeiro.Application;

public sealed record TelegramBotConfig(
    IReadOnlyList<string> AllowedChatIds,
    int PollingTimeoutSec = 30);
