import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, Clock, Plus, Wallet } from 'lucide-react';
import type { Category, CreditCard, OverviewResponse, Transaction } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { formatCents, formatDateBr } from '../../lib/format';

interface OverviewTabProps {
  overview: OverviewResponse | null;
  transactions: Transaction[];
  categories: Category[];
  cards: CreditCard[];
  onNewTransaction: () => void;
  onToggleStatus: (tx: Transaction) => Promise<void>;
  onGoToTransactions: () => void;
}

export function OverviewTab({
  overview,
  transactions,
  categories,
  cards,
  onNewTransaction,
  onToggleStatus,
  onGoToTransactions,
}: OverviewTabProps) {
  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));
  const cardMap = new Map(cards.map((card) => [card.id, card]));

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
      color: categoryId ? (categoryMap.get(categoryId)?.color ?? '#64748b') : '#64748b',
      amountCents,
      percent: totalExpensesCents > 0 ? Math.round((amountCents / totalExpensesCents) * 100) : 0,
    }))
    .sort((a, b) => b.amountCents - a.amountCents);

  const pendingItems = transactions.filter((tx) => tx.status === 'pending').slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Resumo do Mês</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Realizado considera apenas o que já foi pago/recebido; Projetado inclui pendentes.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewTransaction}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Novo lançamento
        </button>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
            <span>Entradas</span>
            <ArrowUpCircle className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
            {formatCents(overview?.summary.realizedIncomeCents ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Projetado: {formatCents(overview?.summary.projectedIncomeCents ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
            <span>Saídas</span>
            <ArrowDownCircle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-rose-600 dark:text-rose-400">
            {formatCents(overview?.summary.realizedExpenseCents ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Projetado: {formatCents(overview?.summary.projectedExpenseCents ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
            <span>Sobra do Mês</span>
            <Wallet className="h-4 w-4 text-sky-500" />
          </div>
          <p
            className={`mt-2 text-2xl font-semibold ${
              (overview?.summary.realizedBalanceCents ?? 0) < 0
                ? 'text-rose-600 dark:text-rose-400'
                : ''
            }`}
          >
            {formatCents(overview?.summary.realizedBalanceCents ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Projetado: {formatCents(overview?.summary.projectedBalanceCents ?? 0)}
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Despesas por Categoria</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Total: {formatCents(totalExpensesCents)}
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <EmptyState
              title="Nenhuma despesa neste mês"
              description="Cadastre uma despesa para acompanhar a distribuição por categoria."
            />
          ) : (
            <div className="space-y-3">
              {categoryBreakdown.map((item) => (
                <div key={item.categoryId ?? 'none'} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {formatCents(item.amountCents)} ({item.percent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(item.percent, 2)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Pendentes no Mês</h3>
            <button
              type="button"
              onClick={onGoToTransactions}
              className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Ver todos ({transactions.length})
            </button>
          </div>

          {pendingItems.length === 0 ? (
            <EmptyState
              title="Tudo quitado por aqui"
              description="Não há lançamentos pendentes neste mês."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingItems.map((tx) => {
                const card = tx.creditCardId ? cardMap.get(tx.creditCardId) : undefined;
                return (
                  <div key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{tx.description}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDateBr(tx.transactionDate)}
                        {card ? ` • ${card.name}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCents(tx.amountCents)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onToggleStatus(tx)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:border-emerald-500 hover:text-emerald-600 dark:border-slate-700 dark:text-slate-300"
                        title="Marcar como pago/recebido"
                      >
                        {tx.status === 'paid' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-amber-500" />
                        )}
                        Baixar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
