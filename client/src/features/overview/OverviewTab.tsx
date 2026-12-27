import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  Plus,
  ReceiptText,
} from 'lucide-react';
import type {
  InstallmentAdvanceSuggestion,
  InstallmentSuggestionsResponse,
} from '../../api/installments';
import type { MonthlyProjectionPoint } from '../../api/projection';
import type { PurchasePlan } from '../../api/purchase-plans';
import type { SavingsBoxesResponse } from '../../api/savings-boxes';
import type {
  Account,
  Category,
  CreditCard,
  OverviewResponse,
  Transaction,
  TransactionType,
} from '../../api/types';
import type { NavId } from '../../components/Shell';
import { EmptyState } from '../../components/EmptyState';
import { MoneyValue } from '../../components/MoneyValue';
import {
  formatMonthLabel,
  formatShortMonthLabel,
  getGreeting,
} from '../../lib/format';

interface OverviewTabProps {
  month: string;
  loading: boolean;
  isPrivate: boolean;
  onTogglePrivacy: () => void;
  overview: OverviewResponse | null;
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  cards: CreditCard[];
  projection6m: MonthlyProjectionPoint[];
  plans: PurchasePlan[];
  savingsBoxes?: SavingsBoxesResponse;
  installmentSuggestions?: InstallmentSuggestionsResponse | null;
  onAdvanceSuggestion?: (suggestion: InstallmentAdvanceSuggestion) => void;
  onNewTransaction: (presetType?: TransactionType, presetRecurring?: boolean) => void;
  onToggleStatus: (tx: Transaction) => Promise<void>;
  onNavigate: (tab: NavId) => void;
}

export function OverviewTab({
  month,
  loading,
  isPrivate,
  onTogglePrivacy,
  overview,
  transactions,
  categories,
  projection6m,
  plans,
  onNewTransaction,
  onNavigate,
}: OverviewTabProps) {
  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));

  const summary = overview?.summary;
  const projectedBalance = summary?.projectedBalanceCents ?? 0;
  const realizedBalance = summary?.realizedBalanceCents ?? 0;
  const projectedIncome = summary?.projectedIncomeCents ?? 0;
  const projectedExpense = summary?.projectedExpenseCents ?? 0;

  const totalFlow = Math.max(1, projectedIncome + projectedExpense);
  const incomeFlowPct = Math.round((projectedIncome / totalFlow) * 100);
  const expenseFlowPct = 100 - incomeFlowPct;

  const expenseItems = transactions.filter((tx) => tx.type === 'expense');
  const totalExpensesCents = expenseItems.reduce((sum, tx) => sum + tx.amountCents, 0);
  const byCategoryMap = new Map<number | null, number>();
  for (const tx of expenseItems) {
    byCategoryMap.set(tx.categoryId, (byCategoryMap.get(tx.categoryId) ?? 0) + tx.amountCents);
  }
  const categoryBreakdown = Array.from(byCategoryMap.entries())
    .map(([categoryId, amountCents]) => ({
      categoryId,
      name: categoryId ? (categoryMap.get(categoryId)?.name ?? 'Sem categoria') : 'Sem categoria',
      color: categoryId ? (categoryMap.get(categoryId)?.color ?? '#15803d') : '#64748b',
      amountCents,
      percent: totalExpensesCents > 0 ? Math.round((amountCents / totalExpensesCents) * 100) : 0,
    }))
    .sort((a, b) => b.amountCents - a.amountCents)
    .slice(0, 6);

  const simulatedPlans = plans.filter((p) => p.status === 'planned' && p.isSimulated);
  const simulatedPlansTotalCents = simulatedPlans.reduce(
    (sum, p) => sum + p.estimatedAmountCents,
    0,
  );

  const maxChartCents = Math.max(
    1,
    ...projection6m.flatMap((p) => [p.totalIncomeCents, p.totalExpenseCents]),
  );

  return (
    <div className="space-y-6">
      {/* Header Contextual estilo Monetis */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--m-primary)]">
            Resumo financeiro
          </p>
          <h1 className="font-brand mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">
            Visão geral
          </h1>
          <p className="mt-0.5 text-sm text-[var(--m-text-secondary)]">
            {getGreeting()} · <span className="capitalize">{formatMonthLabel(month)}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePrivacy}
            aria-label={isPrivate ? 'Mostrar valores' : 'Ocultar valores'}
            aria-pressed={isPrivate}
            className="hidden h-11 w-11 items-center justify-center rounded-[12px] border text-[var(--m-text-secondary)] transition-colors hover:bg-[var(--m-surface-card-hover)] lg:inline-flex"
            style={{
              backgroundColor: 'var(--m-surface-card)',
              borderColor: 'var(--m-border)',
            }}
          >
            {isPrivate ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNewTransaction('expense')}
            className="m-btn-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nova transação</span>
          </button>
        </div>
      </header>

      {/* Grid 4 Cards Principais */}
      <section
        aria-label="Métricas financeiras principais"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* Card 1: Saldo / Sobra Projetada (Hero verde sólido editorial) */}
        <div className="m-hero-card flex flex-col justify-between gap-2 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium" style={{ color: 'var(--m-hero-subtle)' }}>
              Sobra prevista
            </span>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/15"
              style={{ color: 'var(--m-hero-fg)' }}
              aria-label="Abrir extrato completo"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {loading ? (
            <div className="h-8 w-36 rounded-lg bg-white/20" />
          ) : (
            <div className="text-3xl font-bold tracking-tight">
              <MoneyValue cents={projectedBalance} signed hidden={isPrivate} />
            </div>
          )}

          <div className="text-xs font-medium" style={{ color: 'var(--m-hero-subtle)' }}>
            <MoneyValue cents={realizedBalance} signed hidden={isPrivate} /> já realizado
          </div>
        </div>

        {/* Card 2: Entradas do Mês */}
        <div className="m-card flex flex-col justify-between gap-2 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--m-text-secondary)]">Entradas do mês</span>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--m-text-secondary)] hover:text-[var(--m-primary)]"
              aria-label="Ver entradas"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {loading ? (
            <div className="m-skeleton h-8 w-32" />
          ) : (
            <div className="font-brand text-2xl font-semibold tracking-tight text-[var(--app-income)]">
              <MoneyValue
                cents={projectedIncome}
                signed
                forcePositiveSign
                hidden={isPrivate}
              />
            </div>
          )}

          <p className="text-xs text-[var(--m-text-secondary)]">
            Recebido:{' '}
            <MoneyValue cents={summary?.realizedIncomeCents ?? 0} hidden={isPrivate} />
          </p>
        </div>

        {/* Card 3: Saídas do Mês */}
        <div className="m-card flex flex-col justify-between gap-2 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--m-text-secondary)]">Saídas do mês</span>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--m-text-secondary)] hover:text-[var(--m-primary)]"
              aria-label="Ver saídas"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {loading ? (
            <div className="m-skeleton h-8 w-32" />
          ) : (
            <div className="font-brand text-2xl font-semibold tracking-tight text-[var(--app-expense)]">
              <MoneyValue cents={-projectedExpense} signed hidden={isPrivate} />
            </div>
          )}

          <p className="text-xs text-[var(--m-text-secondary)]">
            Pago: <MoneyValue cents={summary?.realizedExpenseCents ?? 0} hidden={isPrivate} />
          </p>
        </div>

        {/* Card 4: Planos Simulados (Highlight Card estilo Monetis) */}
        <button
          type="button"
          onClick={() => onNavigate('plans')}
          className="m-highlight-card flex flex-col justify-between gap-2 p-5 text-left transition-transform hover:-translate-y-0.5 sm:p-6"
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-sm text-[var(--m-text-secondary)]">Planos simulados</span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--m-primary)',
                color: 'var(--m-on-primary)',
              }}
            >
              {simulatedPlans.length} ativo(s)
            </span>
          </div>

          {loading ? (
            <div className="m-skeleton h-8 w-28" />
          ) : (
            <div className="font-brand text-2xl font-bold tracking-tight text-[var(--m-primary)]">
              <MoneyValue cents={simulatedPlansTotalCents} hidden={isPrivate} />
            </div>
          )}

          <div className="flex w-full items-center justify-between text-xs text-[var(--m-text-secondary)]">
            <span>Impacto simulado na projeção</span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--m-primary)]" aria-hidden="true" />
          </div>
        </button>
      </section>

      {/* Ações rápidas principais */}
      <section aria-label="Ações rápidas" className="flex flex-wrap gap-2.5 py-1">
        <button
          type="button"
          onClick={() => onNewTransaction('expense')}
          className="m-card inline-flex min-h-[42px] shrink-0 items-center gap-2 px-4 text-sm font-medium text-[var(--m-text-secondary)] transition-colors hover:text-[var(--m-primary)]"
        >
          <ArrowUpRight className="h-4 w-4 text-[var(--m-primary)]" aria-hidden="true" />
          <span>Registrar saída</span>
        </button>

        <button
          type="button"
          onClick={() => onNewTransaction('income')}
          className="m-card inline-flex min-h-[42px] shrink-0 items-center gap-2 px-4 text-sm font-medium text-[var(--m-text-secondary)] transition-colors hover:text-[var(--m-primary)]"
        >
          <ArrowDownLeft className="h-4 w-4 text-[var(--m-primary)]" aria-hidden="true" />
          <span>Registrar entrada</span>
        </button>
      </section>

      {/* Duas Colunas: Fluxo dos Próximos 6 Meses (HTML/CSS puro) + Gastos por Categoria */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="m-card flex flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-brand text-base font-semibold">Fluxo projetado (6 meses)</h2>
              <p className="text-xs text-[var(--m-text-secondary)]">
                Inclui lançamentos, parcelas, recorrências e planos simulados
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[var(--m-text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-[3px]"
                  style={{ backgroundColor: 'var(--m-primary)' }}
                />
                Entradas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-[3px]"
                  style={{ backgroundColor: 'var(--m-text-muted)' }}
                />
                Saídas
              </span>
            </div>
          </div>

          {/* Gráfico de Colunas em HTML + Tailwind (zero SVG) */}
          <div className="grid h-44 grid-cols-6 items-end gap-2 pt-4 sm:gap-4">
            {projection6m.map((point) => {
              const incHeight = Math.max(
                4,
                Math.round((point.totalIncomeCents / maxChartCents) * 100),
              );
              const expHeight = Math.max(
                4,
                Math.round((point.totalExpenseCents / maxChartCents) * 100),
              );

              return (
                <div key={point.month} className="flex h-full flex-col items-center justify-end gap-2">
                  <div className="flex h-36 w-full items-end justify-center gap-1.5">
                    <div
                      className="w-3.5 rounded-t-[5px] transition-all sm:w-5"
                      style={{
                        height: `${point.totalIncomeCents > 0 ? incHeight : 4}%`,
                        backgroundColor: 'var(--m-primary)',
                        opacity: point.totalIncomeCents > 0 ? 1 : 0.25,
                      }}
                      title={`Entradas ${point.month}`}
                    />
                    <div
                      className="w-3.5 rounded-t-[5px] transition-all sm:w-5"
                      style={{
                        height: `${point.totalExpenseCents > 0 ? expHeight : 4}%`,
                        backgroundColor: 'var(--m-text-muted)',
                        opacity: point.totalExpenseCents > 0 ? 0.85 : 0.25,
                      }}
                      title={`Saídas ${point.month}`}
                    />
                  </div>
                  <span className="text-[11px] font-medium capitalize text-[var(--m-text-secondary)]">
                    {formatShortMonthLabel(point.month)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Barra ultrafina proporcional do mês selecionado + 3 colunas */}
          <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--m-border)' }}>
            <div
              className="flex h-1 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--m-border)' }}
              aria-hidden="true"
            >
              <div
                className="h-full transition-all"
                style={{
                  width: `${incomeFlowPct}%`,
                  backgroundColor: 'var(--app-income)',
                }}
              />
              <div
                className="h-full transition-all"
                style={{
                  width: `${expenseFlowPct}%`,
                  backgroundColor: 'var(--app-expense)',
                }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <span className="block text-[var(--m-text-secondary)]">Entradas (mês)</span>
                <span className="mt-0.5 block text-sm font-semibold text-[var(--app-income)]">
                  <MoneyValue cents={projectedIncome} signed forcePositiveSign hidden={isPrivate} />
                </span>
              </div>
              <div>
                <span className="block text-[var(--m-text-secondary)]">Saídas (mês)</span>
                <span className="mt-0.5 block text-sm font-semibold text-[var(--app-expense)]">
                  <MoneyValue cents={-projectedExpense} signed hidden={isPrivate} />
                </span>
              </div>
              <div>
                <span className="block text-[var(--m-text-secondary)]">Resultado</span>
                <span
                  className={`mt-0.5 block text-sm font-semibold ${
                    projectedBalance < 0
                      ? 'text-[var(--app-expense)]'
                      : 'text-[var(--app-income)]'
                  }`}
                >
                  <MoneyValue cents={projectedBalance} signed hidden={isPrivate} />
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Gastos por Categoria */}
        <section className="m-card flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-brand text-base font-semibold">Gastos por categoria</h2>
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="text-xs font-semibold text-[var(--m-primary)] hover:underline"
            >
              Gerenciar
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="m-skeleton h-8 w-full" />
              <div className="m-skeleton h-8 w-full" />
              <div className="m-skeleton h-8 w-full" />
            </div>
          ) : categoryBreakdown.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="Sem despesas neste mês"
              description="As categorias aparecerão aqui conforme você registrar suas saídas."
            />
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map((item) => (
                <div key={item.categoryId ?? 'none'} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--m-text-primary)]">{item.name}</span>
                    <span className="tabular-nums text-[var(--m-text-secondary)]">
                      <MoneyValue cents={item.amountCents} hidden={isPrivate} /> ({item.percent}%)
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--m-surface-subtle)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(item.percent, 3)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
