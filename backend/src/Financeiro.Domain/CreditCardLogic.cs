namespace Financeiro.Domain;

public sealed record InstallmentDraft(
    int InstallmentNumber,
    long AmountCents,
    string CompetenceMonth,
    string Status);

public sealed record InstallmentSchedule(
    string FirstCompetenceMonth,
    List<InstallmentDraft> Installments);

public static class CreditCardLogic
{
    public static string CalculateInvoiceMonth(string purchaseDate, int closingDay)
    {
        Dates.AssertDateKey(purchaseDate, "purchaseDate");
        if (closingDay < 1 || closingDay > 31)
            throw new ValidationError("O dia de fechamento do cartão deve estar entre 1 e 31.");

        var purchaseDay = int.Parse(purchaseDate.Substring(8, 2));
        var purchaseMonth = Dates.MonthKeyFromDate(purchaseDate);
        return purchaseDay < closingDay ? purchaseMonth : Dates.AddMonths(purchaseMonth, 1);
    }

    public static InstallmentSchedule BuildInstallmentSchedule(
        long totalAmountCents,
        int installmentCount,
        string purchaseDate,
        int paidInstallmentsCount = 0,
        int? closingDay = null,
        string? firstCompetenceMonth = null)
    {
        Dates.AssertDateKey(purchaseDate, "purchaseDate");
        var amounts = Money.SplitInstallmentsCents(totalAmountCents, installmentCount);

        if (paidInstallmentsCount < 0 || paidInstallmentsCount > installmentCount)
            throw new ValidationError(
                "O número de parcelas já pagas deve estar entre 0 e o total de parcelas.");

        var firstMonth = !string.IsNullOrWhiteSpace(firstCompetenceMonth)
            ? Dates.AssertMonthKey(firstCompetenceMonth, "firstCompetenceMonth")
            : closingDay.HasValue
                ? CalculateInvoiceMonth(purchaseDate, closingDay.Value)
                : Dates.MonthKeyFromDate(purchaseDate);

        var installments = amounts.Select((amount, idx) => new InstallmentDraft(
            InstallmentNumber: idx + 1,
            AmountCents: amount,
            CompetenceMonth: Dates.AddMonths(firstMonth, idx),
            Status: idx < paidInstallmentsCount ? "paid" : "pending")).ToList();

        return new InstallmentSchedule(firstMonth, installments);
    }
}
