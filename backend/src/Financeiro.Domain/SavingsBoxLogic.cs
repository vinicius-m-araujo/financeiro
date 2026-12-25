namespace Financeiro.Domain;

public static class SavingsBoxLogic
{
    private static int MonthsInclusiveDelta(string fromMonth, string toMonth)
    {
        var fy = int.Parse(fromMonth[..4]);
        var fm = int.Parse(fromMonth.Substring(5, 2));
        var ty = int.Parse(toMonth[..4]);
        var tm = int.Parse(toMonth.Substring(5, 2));
        return (ty - fy) * 12 + (tm - fm) + 1;
    }

    public static SavingsBoxSummary CalculateSummary(SavingsBoxRecord box, string currentMonth)
    {
        var remaining = Math.Max(0, box.TargetAmountCents - box.CurrentAmountCents);
        var progress = box.TargetAmountCents > 0
            ? (int)Math.Min(100, Math.Round((double)box.CurrentAmountCents / box.TargetAmountCents * 100))
            : 0;

        long? suggested = null;
        if (!string.IsNullOrEmpty(box.TargetMonth) && remaining > 0)
        {
            if (Dates.CompareMonths(box.TargetMonth, currentMonth) >= 0)
            {
                var months = Math.Max(1, MonthsInclusiveDelta(currentMonth, box.TargetMonth));
                suggested = (long)Math.Ceiling((double)remaining / months);
            }
            else
            {
                suggested = remaining;
            }
        }

        return new SavingsBoxSummary(
            box.Id,
            box.Name,
            box.TargetAmountCents,
            box.CurrentAmountCents,
            box.TargetMonth,
            box.Color,
            box.Notes,
            box.IsArchived,
            box.CreatedAt,
            remaining,
            progress,
            suggested);
    }
}
