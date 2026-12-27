namespace Financeiro.Domain;

public sealed record AppSettingRecord(string Key, string Value, string UpdatedAt);

public sealed record AnnualPlanSettings(
    string Mode,
    string CoupleLabel,
    string Person1Label,
    string Person2Label);

public sealed record TelegramEnvFallback(
    string BotToken,
    IReadOnlyList<string> AllowedChatIds,
    int PollingTimeoutSec);

public sealed record EffectiveTelegramSettings(
    string Source,
    string BotToken,
    IReadOnlyList<string> AllowedChatIds,
    int PollingTimeoutSec);

public sealed record TelegramPublicSettings(
    string Source,
    bool Configured,
    string? MaskedToken,
    IReadOnlyList<string> AllowedChatIds,
    int PollingTimeoutSec);
