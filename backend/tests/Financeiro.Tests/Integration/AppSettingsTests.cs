using Financeiro.Application;
using Financeiro.Domain;
using Financeiro.Infrastructure;
using Xunit;

namespace Financeiro.Tests.Integration;

public sealed class AppSettingsTests
{
    [Fact]
    public void AnnualPlanSettings_DefaultsAndUpdatesModeAndLabels()
    {
        using var db = SqliteTestFactory.CreateInMemoryDb(out var conn);
        using var _ = conn;
        var service = new AppSettingsService(new SqliteAppSettingsRepository(db), new FixedClock("2026-12-27"));

        var defaults = service.GetAnnualPlanSettings();
        Assert.Equal("couple", defaults.Mode);
        Assert.Equal("Casal", defaults.CoupleLabel);
        Assert.Equal("Pessoa 1", defaults.Person1Label);
        Assert.Equal("Pessoa 2", defaults.Person2Label);

        var updated = service.UpdateAnnualPlanSettings("individual", "Nós", "Ana", "Bruno");
        Assert.Equal("individual", updated.Mode);
        Assert.Equal("Nós", updated.CoupleLabel);
        Assert.Equal("Ana", updated.Person1Label);
        Assert.Equal("Bruno", updated.Person2Label);

        var reloaded = service.GetAnnualPlanSettings();
        Assert.Equal(updated, reloaded);
    }

    [Fact]
    public void AnnualPlanSettings_RejectsInvalidModeOrOversizedLabel()
    {
        using var db = SqliteTestFactory.CreateInMemoryDb(out var conn);
        using var _ = conn;
        var service = new AppSettingsService(new SqliteAppSettingsRepository(db), new FixedClock("2026-12-27"));

        Assert.Throws<ValidationError>(() => service.UpdateAnnualPlanSettings("team", "Casal", "A", "B"));
        Assert.Throws<ValidationError>(() => service.UpdateAnnualPlanSettings("couple", "Casal", new string('A', 41), "B"));
    }

    [Fact]
    public void TelegramSettings_RespectsEnvPrecedenceAndMasksToken()
    {
        using var db = SqliteTestFactory.CreateInMemoryDb(out var conn);
        using var _ = conn;
        var service = new AppSettingsService(new SqliteAppSettingsRepository(db), new FixedClock("2026-12-27"));
        var emptyEnv = new TelegramEnvFallback("", [], 30);

        var initial = service.GetTelegramPublicSettings(emptyEnv);
        Assert.Equal("none", initial.Source);
        Assert.False(initial.Configured);

        var saved = service.UpdateTelegramSettings(emptyEnv, "123456789:ABCDEF1234567890WXYZ", false, ["111", "222", "111"]);
        Assert.Equal("ui", saved.Source);
        Assert.True(saved.Configured);
        Assert.Equal("123456789:••••••WXYZ", saved.MaskedToken);
        Assert.Equal(["111", "222"], saved.AllowedChatIds);

        var envOverride = new TelegramEnvFallback("999999:ENVTOKEN12345678", ["777"], 20);
        var effective = service.ResolveEffectiveTelegramSettings(envOverride);
        Assert.Equal("env", effective.Source);
        Assert.Equal("999999:ENVTOKEN12345678", effective.BotToken);
        Assert.Equal(["777"], effective.AllowedChatIds);

        var cleared = service.UpdateTelegramSettings(emptyEnv, null, true, []);
        Assert.Equal("none", cleared.Source);
        Assert.False(cleared.Configured);
        Assert.Empty(cleared.AllowedChatIds);
    }

    [Fact]
    public void TelegramSettings_RejectsInvalidTokenOrChatId()
    {
        using var db = SqliteTestFactory.CreateInMemoryDb(out var conn);
        using var _ = conn;
        var service = new AppSettingsService(new SqliteAppSettingsRepository(db), new FixedClock("2026-12-27"));
        var emptyEnv = new TelegramEnvFallback("", [], 30);

        Assert.Throws<ValidationError>(() => service.UpdateTelegramSettings(emptyEnv, "invalido", false, null));
        Assert.Throws<ValidationError>(() => service.UpdateTelegramSettings(emptyEnv, null, false, ["abc"]));
    }
}
