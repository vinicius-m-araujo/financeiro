namespace Financeiro.Domain;

public sealed record MonthlySummary(
    long RealizedIncomeCents,
    long ProjectedIncomeCents,
    long RealizedExpenseCents,
    long ProjectedExpenseCents,
    long RealizedBalanceCents,
    long ProjectedBalanceCents);
