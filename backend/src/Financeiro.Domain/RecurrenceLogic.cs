namespace Financeiro.Domain;

public static class RecurrenceLogic
{
    public static bool DoesRuleApplyToMonth(RecurringRuleRecord rule, string monthKey)
    {
        Dates.AssertMonthKey(monthKey, "monthKey");
        if (!rule.IsActive) return false;
        if (Dates.CompareMonths(monthKey, rule.StartMonth) < 0) return false;
        if (!string.IsNullOrEmpty(rule.EndMonth) && Dates.CompareMonths(monthKey, rule.EndMonth) > 0)
            return false;

        return rule.Frequency switch
        {
            "monthly" => true,
            "yearly" => rule.StartMonth.Substring(5, 2) == monthKey.Substring(5, 2),
            _ => false
        };
    }
}
