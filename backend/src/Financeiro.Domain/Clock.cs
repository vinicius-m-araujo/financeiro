namespace Financeiro.Domain;

public interface IClock
{
    string TodayDateKey();
    string CurrentMonthKey();
    string NowIso();
}

public sealed class SystemClock : IClock
{
    public static readonly SystemClock Instance = new();

    public string TodayDateKey()
    {
        var now = DateTime.Now;
        return $"{now.Year:D4}-{now.Month:D2}-{now.Day:D2}";
    }

    public string CurrentMonthKey() => TodayDateKey()[..7];

    public string NowIso() => DateTimeOffset.UtcNow.ToString("O");
}
