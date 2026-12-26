using System.Text.RegularExpressions;

namespace Financeiro.Domain;

public static partial class Dates
{
    [GeneratedRegex(@"^\d{4}-(0[1-9]|1[0-2])$")]
    private static partial Regex MonthKeyRegex();

    [GeneratedRegex(@"^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$")]
    private static partial Regex DateKeyRegex();

    public static bool IsValidMonthKey(string value) =>
        !string.IsNullOrEmpty(value) && MonthKeyRegex().IsMatch(value);

    public static string AssertMonthKey(string value, string fieldName = "competência")
    {
        if (!IsValidMonthKey(value))
            throw new ValidationError($"O campo \"{fieldName}\" deve estar no formato YYYY-MM.");
        return value;
    }

    public static bool IsValidDateKey(string value)
    {
        if (string.IsNullOrEmpty(value) || !DateKeyRegex().IsMatch(value))
            return false;

        var year = int.Parse(value[..4]);
        var month = int.Parse(value.Substring(5, 2));
        var day = int.Parse(value.Substring(8, 2));
        return day <= DateTime.DaysInMonth(year, month);
    }

    public static string AssertDateKey(string value, string fieldName = "data")
    {
        if (!IsValidDateKey(value))
            throw new ValidationError($"O campo \"{fieldName}\" deve ser uma data válida no formato YYYY-MM-DD.");
        return value;
    }

    public static string MonthKeyFromDate(string dateKey)
    {
        AssertDateKey(dateKey);
        return dateKey[..7];
    }

    public static string AddMonths(string monthKey, int delta)
    {
        AssertMonthKey(monthKey);
        var year = int.Parse(monthKey[..4]);
        var month = int.Parse(monthKey.Substring(5, 2));
        var totalMonths = year * 12 + (month - 1) + delta;
        var nextYear = totalMonths / 12;
        var nextMonth = (totalMonths % 12) + 1;
        return $"{nextYear:D4}-{nextMonth:D2}";
    }

    public static int CompareMonths(string firstMonth, string secondMonth)
    {
        AssertMonthKey(firstMonth);
        AssertMonthKey(secondMonth);
        return string.CompareOrdinal(firstMonth, secondMonth);
    }

    public static string BuildDateInMonth(string monthKey, int dayOfMonth)
    {
        AssertMonthKey(monthKey);
        var year = int.Parse(monthKey[..4]);
        var month = int.Parse(monthKey.Substring(5, 2));
        var safeDay = Math.Min(Math.Max(1, dayOfMonth), DateTime.DaysInMonth(year, month));
        return $"{monthKey}-{safeDay:D2}";
    }

    public static List<string> BuildMonthSequence(string startMonth, int count)
    {
        AssertMonthKey(startMonth);
        return Enumerable.Range(0, count).Select(offset => AddMonths(startMonth, offset)).ToList();
    }

    public static string ShiftDays(string dateKey, int deltaDays)
    {
        AssertDateKey(dateKey);
        var dt = DateOnly.ParseExact(dateKey, "yyyy-MM-dd").AddDays(deltaDays);
        return dt.ToString("yyyy-MM-dd");
    }

    public static string DateKeyFromUnixSeconds(long unixSeconds)
    {
        var local = DateTimeOffset.FromUnixTimeSeconds(unixSeconds).ToLocalTime();
        return $"{local.Year:D4}-{local.Month:D2}-{local.Day:D2}";
    }
}
