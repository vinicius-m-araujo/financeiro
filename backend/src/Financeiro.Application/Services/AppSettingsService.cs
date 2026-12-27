using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class AppSettingsService(
    IAppSettingsRepository repository,
    IClock clock)
{
    public const string KeyAnnualPlanMode = "annual_plan_mode";
    public const string KeyAnnualCoupleLabel = "annual_plan_owner_couple_label";
    public const string KeyAnnualPerson1Label = "annual_plan_owner_person1_label";
    public const string KeyAnnualPerson2Label = "annual_plan_owner_person2_label";
    public const string KeyTelegramBotToken = "telegram_bot_token";
    public const string KeyTelegramAllowedChatIds = "telegram_allowed_chat_ids";

    public const string DefaultMode = "couple";
    public const string DefaultCoupleLabel = "Casal";
    public const string DefaultPerson1Label = "Pessoa 1";
    public const string DefaultPerson2Label = "Pessoa 2";

    public static readonly HashSet<string> ValidAnnualModes = ["couple", "individual"];

    public AnnualPlanSettings GetAnnualPlanSettings()
    {
        var values = repository.GetMany([
            KeyAnnualPlanMode,
            KeyAnnualCoupleLabel,
            KeyAnnualPerson1Label,
            KeyAnnualPerson2Label
        ]);

        var mode = values.TryGetValue(KeyAnnualPlanMode, out var rawMode) && ValidAnnualModes.Contains(rawMode)
            ? rawMode
            : DefaultMode;

        return new AnnualPlanSettings(
            mode,
            NonEmptyOrDefault(values.GetValueOrDefault(KeyAnnualCoupleLabel), DefaultCoupleLabel),
            NonEmptyOrDefault(values.GetValueOrDefault(KeyAnnualPerson1Label), DefaultPerson1Label),
            NonEmptyOrDefault(values.GetValueOrDefault(KeyAnnualPerson2Label), DefaultPerson2Label));
    }

    public AnnualPlanSettings UpdateAnnualPlanSettings(
        string? mode,
        string? coupleLabel,
        string? person1Label,
        string? person2Label)
    {
        var normalizedMode = string.IsNullOrWhiteSpace(mode) ? DefaultMode : mode.Trim().ToLowerInvariant();
        if (!ValidAnnualModes.Contains(normalizedMode))
            throw new ValidationError("Modo inválido. Use: couple (casal) ou individual.");

        var normalizedCouple = ValidateLabel(coupleLabel, DefaultCoupleLabel, "rótulo de casal");
        var normalizedPerson1 = ValidateLabel(person1Label, DefaultPerson1Label, "nome da Pessoa 1");
        var normalizedPerson2 = ValidateLabel(person2Label, DefaultPerson2Label, "nome da Pessoa 2");

        repository.SetMany(
            new Dictionary<string, string>
            {
                [KeyAnnualPlanMode] = normalizedMode,
                [KeyAnnualCoupleLabel] = normalizedCouple,
                [KeyAnnualPerson1Label] = normalizedPerson1,
                [KeyAnnualPerson2Label] = normalizedPerson2
            },
            clock.NowIso());

        return new AnnualPlanSettings(normalizedMode, normalizedCouple, normalizedPerson1, normalizedPerson2);
    }

    public EffectiveTelegramSettings ResolveEffectiveTelegramSettings(TelegramEnvFallback envFallback)
    {
        if (!string.IsNullOrWhiteSpace(envFallback.BotToken))
        {
            return new EffectiveTelegramSettings(
                "env",
                envFallback.BotToken.Trim(),
                envFallback.AllowedChatIds,
                Math.Clamp(envFallback.PollingTimeoutSec, 5, 60));
        }

        var values = repository.GetMany([KeyTelegramBotToken, KeyTelegramAllowedChatIds]);
        var storedToken = (values.GetValueOrDefault(KeyTelegramBotToken) ?? "").Trim();
        if (string.IsNullOrWhiteSpace(storedToken))
        {
            return new EffectiveTelegramSettings(
                "none",
                "",
                [],
                Math.Clamp(envFallback.PollingTimeoutSec, 5, 60));
        }

        var chatIds = ParseChatIds(values.GetValueOrDefault(KeyTelegramAllowedChatIds));
        return new EffectiveTelegramSettings(
            "ui",
            storedToken,
            chatIds,
            Math.Clamp(envFallback.PollingTimeoutSec, 5, 60));
    }

    public TelegramPublicSettings GetTelegramPublicSettings(TelegramEnvFallback envFallback)
    {
        var effective = ResolveEffectiveTelegramSettings(envFallback);
        return new TelegramPublicSettings(
            effective.Source,
            !string.IsNullOrWhiteSpace(effective.BotToken),
            MaskToken(effective.BotToken),
            effective.AllowedChatIds,
            effective.PollingTimeoutSec);
    }

    public TelegramPublicSettings UpdateTelegramSettings(
        TelegramEnvFallback envFallback,
        string? botToken,
        bool clearToken,
        IReadOnlyList<string>? allowedChatIds)
    {
        var valuesToSave = new Dictionary<string, string>();
        var current = repository.GetMany([KeyTelegramBotToken, KeyTelegramAllowedChatIds]);

        if (clearToken)
        {
            valuesToSave[KeyTelegramBotToken] = "";
        }
        else if (!string.IsNullOrWhiteSpace(botToken))
        {
            var trimmed = botToken.Trim();
            if (!trimmed.Contains(':') || trimmed.Length < 15)
                throw new ValidationError("Token do Telegram inválido. Copie o token completo enviado pelo @BotFather.");
            valuesToSave[KeyTelegramBotToken] = trimmed;
        }
        else if (!current.ContainsKey(KeyTelegramBotToken))
        {
            valuesToSave[KeyTelegramBotToken] = "";
        }

        if (allowedChatIds is not null)
        {
            var normalizedIds = allowedChatIds
                .Select(id => id.Trim())
                .Where(id => id.Length > 0)
                .Distinct(StringComparer.Ordinal)
                .ToList();

            foreach (var chatId in normalizedIds)
            {
                if (!chatId.All(ch => char.IsAsciiDigit(ch) || ch == '-') || chatId == "-")
                    throw new ValidationError($"Chat ID inválido: '{chatId}'. Use apenas números.");
            }

            valuesToSave[KeyTelegramAllowedChatIds] = string.Join(",", normalizedIds);
        }

        if (valuesToSave.Count > 0)
            repository.SetMany(valuesToSave, clock.NowIso());

        return GetTelegramPublicSettings(envFallback);
    }

    public string ResolveTokenForProbe(TelegramEnvFallback envFallback, string? suppliedToken)
    {
        if (!string.IsNullOrWhiteSpace(suppliedToken))
            return suppliedToken.Trim();

        var effective = ResolveEffectiveTelegramSettings(envFallback);
        if (string.IsNullOrWhiteSpace(effective.BotToken))
            throw new ValidationError("Informe o token do bot antes de testar ou detectar o Chat ID.");

        return effective.BotToken;
    }

    public static string? MaskToken(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return null;
        var trimmed = token.Trim();
        if (trimmed.Length <= 8) return "••••";
        var colonIndex = trimmed.IndexOf(':');
        var prefix = colonIndex > 0 && colonIndex <= 12 ? trimmed[..(colonIndex + 1)] : "";
        return $"{prefix}••••••{trimmed[^4..]}";
    }

    public static List<string> ParseChatIds(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return [];
        return raw
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.Ordinal)
            .ToList();
    }

    private static string ValidateLabel(string? raw, string fallback, string fieldDescription)
    {
        var value = string.IsNullOrWhiteSpace(raw) ? fallback : raw.Trim();
        if (value.Length > 40)
            throw new ValidationError($"O {fieldDescription} deve ter no máximo 40 caracteres.");
        return value;
    }

    private static string NonEmptyOrDefault(string? raw, string fallback) =>
        string.IsNullOrWhiteSpace(raw) ? fallback : raw.Trim();
}
