using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class PurchasePlanService(
    IPurchasePlanRepository purchasePlanRepository,
    ICategoryReader categoryReader,
    ICreditCardReader creditCardReader,
    ITransactionRepository transactionRepository,
    InstallmentService installmentService,
    IClock clock)
{
    public List<PurchasePlanRecord> List() => purchasePlanRepository.List();

    public PurchasePlanRecord Create(
        string name,
        long estimatedAmountCents,
        int installmentCount,
        string plannedStartMonth,
        long? creditCardId = null,
        long? categoryId = null,
        string priority = "medium",
        bool isSimulated = true,
        string? notes = null)
    {
        var trimmedName = name.Trim();
        if (string.IsNullOrEmpty(trimmedName)) throw new ValidationError("O nome do plano é obrigatório.");
        Money.AssertPositiveCents(estimatedAmountCents, "estimatedAmountCents");
        if (installmentCount < 1 || installmentCount > 120) throw new ValidationError("O número de parcelas deve estar entre 1 e 120.");
        Dates.AssertMonthKey(plannedStartMonth, "plannedStartMonth");

        ReferenceValidator.EnsureCreditCardExists(creditCardReader, creditCardId);
        ReferenceValidator.EnsureCategoryExists(categoryReader, categoryId);

        return purchasePlanRepository.Create(
            trimmedName, estimatedAmountCents, installmentCount, creditCardId, categoryId, plannedStartMonth, priority, isSimulated, notes?.Trim());
    }

    public PurchasePlanRecord Update(
        long id,
        string? name,
        long? estimatedAmountCents,
        int? installmentCount,
        bool updateCard,
        long? creditCardId,
        bool updateCategory,
        long? categoryId,
        string? plannedStartMonth,
        string? priority,
        bool? isSimulated,
        string? status,
        bool updateNotes,
        string? notes)
    {
        if (name is not null && string.IsNullOrWhiteSpace(name)) throw new ValidationError("O nome do plano não pode ser vazio.");
        if (estimatedAmountCents.HasValue) Money.AssertPositiveCents(estimatedAmountCents.Value, "estimatedAmountCents");
        if (installmentCount is < 1 or > 120) throw new ValidationError("O número de parcelas deve estar entre 1 e 120.");
        if (plannedStartMonth is not null) Dates.AssertMonthKey(plannedStartMonth, "plannedStartMonth");

        if (updateCard) ReferenceValidator.EnsureCreditCardExists(creditCardReader, creditCardId);
        if (updateCategory) ReferenceValidator.EnsureCategoryExists(categoryReader, categoryId);

        return purchasePlanRepository.Update(
            id,
            name?.Trim(),
            estimatedAmountCents,
            installmentCount,
            updateCard,
            creditCardId,
            updateCategory,
            categoryId,
            plannedStartMonth,
            priority,
            isSimulated,
            status,
            updateNotes,
            notes?.Trim()) ?? throw new NotFoundError("Plano de compra não encontrado.");
    }

    public (PurchasePlanRecord Plan, object Created) ConvertToPurchase(
        long id,
        string? purchaseDateParam = null,
        string? firstCompetenceMonthParam = null)
    {
        var plan = purchasePlanRepository.FindById(id) ?? throw new NotFoundError("Plano de compra não encontrado.");
        if (plan.Status == "converted") throw new ConflictError("Este plano já foi efetivado anteriormente.");

        var purchaseDate = !string.IsNullOrWhiteSpace(purchaseDateParam)
            ? Dates.AssertDateKey(purchaseDateParam, "purchaseDate")
            : clock.TodayDateKey();
        var firstCompetenceMonth = !string.IsNullOrWhiteSpace(firstCompetenceMonthParam)
            ? Dates.AssertMonthKey(firstCompetenceMonthParam, "firstCompetenceMonth")
            : plan.PlannedStartMonth;

        object createdPurchase;
        if (plan.InstallmentCount > 1)
        {
            var (group, transactions) = installmentService.CreatePurchase(
                plan.Name,
                plan.EstimatedAmountCents,
                plan.InstallmentCount,
                purchaseDate,
                creditCardId: plan.CreditCardId,
                categoryId: plan.CategoryId,
                firstCompetenceMonth: firstCompetenceMonth,
                source: "plan",
                notes: plan.Notes);
            createdPurchase = new { group, transactions };
        }
        else
        {
            createdPurchase = transactionRepository.Create(new CreateTransactionData(
                Description: plan.Name,
                Type: "expense",
                AmountCents: plan.EstimatedAmountCents,
                TransactionDate: purchaseDate,
                CompetenceMonth: firstCompetenceMonth,
                Status: "pending",
                CategoryId: plan.CategoryId,
                CreditCardId: plan.CreditCardId,
                Source: "plan",
                Notes: plan.Notes));
        }

        var updatedPlan = purchasePlanRepository.Update(
            id, null, null, null, false, null, false, null, null, null, false, "converted", false, null)!;
        return (updatedPlan, createdPurchase);
    }

    public void Delete(long id)
    {
        if (!purchasePlanRepository.Delete(id)) throw new NotFoundError("Plano de compra não encontrado.");
    }
}
