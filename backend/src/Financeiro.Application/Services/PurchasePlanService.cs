using Financeiro.Domain;

namespace Financeiro.Application;

public sealed class PurchasePlanService(
    IPurchasePlanRepository repo,
    ICategoryReader categoryReader,
    ICreditCardReader cardReader,
    ITransactionRepository txRepo,
    InstallmentService installmentService,
    IClock clock)
{
    public List<PurchasePlanRecord> List() => repo.List();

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
        var trimmed = name.Trim();
        if (string.IsNullOrEmpty(trimmed)) throw new ValidationError("O nome do plano é obrigatório.");
        Money.AssertPositiveCents(estimatedAmountCents, "estimatedAmountCents");
        if (installmentCount < 1 || installmentCount > 120) throw new ValidationError("O número de parcelas deve estar entre 1 e 120.");
        Dates.AssertMonthKey(plannedStartMonth, "plannedStartMonth");

        ReferenceValidator.EnsureCreditCardExists(cardReader, creditCardId);
        ReferenceValidator.EnsureCategoryExists(categoryReader, categoryId);

        return repo.Create(trimmed, estimatedAmountCents, installmentCount, creditCardId, categoryId, plannedStartMonth, priority, isSimulated, notes?.Trim());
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

        if (updateCard) ReferenceValidator.EnsureCreditCardExists(cardReader, creditCardId);
        if (updateCategory) ReferenceValidator.EnsureCategoryExists(categoryReader, categoryId);

        return repo.Update(id, name?.Trim(), estimatedAmountCents, installmentCount, updateCard, creditCardId, updateCategory, categoryId, plannedStartMonth, priority, isSimulated, status, updateNotes, notes?.Trim())
            ?? throw new NotFoundError("Plano de compra não encontrado.");
    }

    public (PurchasePlanRecord Plan, object Created) ConvertToPurchase(long id, string? purchaseDateParam = null, string? firstCompetenceMonthParam = null)
    {
        var plan = repo.FindById(id) ?? throw new NotFoundError("Plano de compra não encontrado.");
        if (plan.Status == "converted") throw new ConflictError("Este plano já foi efetivado anteriormente.");

        var purchaseDate = !string.IsNullOrWhiteSpace(purchaseDateParam)
            ? Dates.AssertDateKey(purchaseDateParam, "purchaseDate")
            : clock.TodayDateKey();
        var firstMonth = !string.IsNullOrWhiteSpace(firstCompetenceMonthParam)
            ? Dates.AssertMonthKey(firstCompetenceMonthParam, "firstCompetenceMonth")
            : plan.PlannedStartMonth;

        object created;
        if (plan.InstallmentCount > 1)
        {
            var result = installmentService.CreatePurchase(
                plan.Name,
                plan.EstimatedAmountCents,
                plan.InstallmentCount,
                purchaseDate,
                creditCardId: plan.CreditCardId,
                categoryId: plan.CategoryId,
                firstCompetenceMonth: firstMonth,
                source: "plan",
                notes: plan.Notes);
            created = new { group = result.Group, transactions = result.Transactions };
        }
        else
        {
            created = txRepo.Create(new CreateTransactionData(
                Description: plan.Name,
                Type: "expense",
                AmountCents: plan.EstimatedAmountCents,
                TransactionDate: purchaseDate,
                CompetenceMonth: firstMonth,
                Status: "pending",
                CategoryId: plan.CategoryId,
                CreditCardId: plan.CreditCardId,
                Source: "plan",
                Notes: plan.Notes));
        }

        var updated = repo.Update(id, null, null, null, false, null, false, null, null, null, false, "converted", false, null)!;
        return (updated, created);
    }

    public void Delete(long id)
    {
        if (!repo.Delete(id)) throw new NotFoundError("Plano de compra não encontrado.");
    }
}
