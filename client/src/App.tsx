import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  LayoutDashboard,
  Moon,
  ShoppingBag,
  Sun,
  Tags,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  createTransaction,
  deleteTransaction,
  toggleTransactionStatus,
  updateTransaction,
  type SaveTransactionPayload,
} from './api/transactions';
import type { Transaction } from './api/types';
import { CardsTab } from './features/cards/CardsTab';
import { CategoriesTab } from './features/categories/CategoriesTab';
import { OverviewTab } from './features/overview/OverviewTab';
import { PlansTab } from './features/plans/PlansTab';
import { ProjectionTab } from './features/projection/ProjectionTab';
import { TransactionFormModal } from './features/transactions/TransactionFormModal';
import { TransactionsTab } from './features/transactions/TransactionsTab';
import { useMonthlyData } from './hooks/useMonthlyData';
import { currentMonthKey, formatMonthLabel, shiftMonth } from './lib/format';

const NAV_ITEMS = [
  { id: 'overview', label: 'Visão Mensal', icon: LayoutDashboard },
  { id: 'transactions', label: 'Lançamentos', icon: Wallet },
  { id: 'cards', label: 'Cartões & Parcelas', icon: CreditCard },
  { id: 'plans', label: 'Planos de Compras', icon: ShoppingBag },
  { id: 'projection', label: 'Projeção 6–12m', icon: CalendarRange },
  { id: 'categories', label: 'Categorias & CSV', icon: Tags },
] as const;

type NavId = (typeof NAV_ITEMS)[number]['id'];

export default function App() {
  const [month, setMonth] = useState<string>(currentMonthKey);
  const [activeTab, setActiveTab] = useState<NavId>('overview');
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('financeiro:theme') === 'dark';
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const { health, overview, transactions, categories, accounts, cards, installmentGroups, error, reload } =
    useMonthlyData(month);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('financeiro:theme', dark ? 'dark' : 'light');
  }, [dark]);

  async function handleSaveTransaction(payload: SaveTransactionPayload, editingId?: number) {
    if (editingId) {
      await updateTransaction(editingId, payload);
    } else {
      await createTransaction(payload);
    }
    await reload();
  }

  async function handleToggleStatus(tx: Transaction) {
    const nextStatus = tx.status === 'paid' ? 'pending' : 'paid';
    await toggleTransactionStatus(tx.id, nextStatus);
    await reload();
  }

  async function handleDeleteTransaction(id: number) {
    await deleteTransaction(id);
    await reload();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 font-semibold text-white">
              R$
            </div>
            <div>
              <h1 className="text-base font-semibold leading-tight">Financeiro</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Controle mensal local &amp; projeções
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 sm:inline-flex">
              <Database className="h-3.5 w-3.5" />
              {health?.database === 'connected' ? 'SQLite OK' : '...'}
            </span>

            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMonth((prev) => shiftMonth(prev, -1))}
                className="rounded-md p-1.5 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700"
                aria-label="Mês anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-36 px-2 text-center text-sm font-medium capitalize">
                {formatMonthLabel(month)}
              </span>
              <button
                type="button"
                onClick={() => setMonth((prev) => shiftMonth(prev, 1))}
                className="rounded-md p-1.5 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700"
                aria-label="Próximo mês"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDark((prev) => !prev)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Alternar tema claro ou escuro"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewTab
            overview={overview}
            transactions={transactions}
            categories={categories}
            cards={cards}
            onNewTransaction={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            onToggleStatus={handleToggleStatus}
            onGoToTransactions={() => setActiveTab('transactions')}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionsTab
            transactions={transactions}
            categories={categories}
            accounts={accounts}
            cards={cards}
            onNew={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            onEdit={(tx) => {
              setEditingTx(tx);
              setModalOpen(true);
            }}
            onToggleStatus={handleToggleStatus}
            onDelete={handleDeleteTransaction}
          />
        )}

        {activeTab === 'cards' && (
          <CardsTab
            month={month}
            cards={cards}
            categories={categories}
            installmentGroups={installmentGroups}
            onRefresh={reload}
          />
        )}

        {activeTab === 'plans' && (
          <PlansTab
            month={month}
            categories={categories}
            cards={cards}
            onRefreshGlobal={reload}
          />
        )}

        {activeTab === 'projection' && (
          <ProjectionTab
            month={month}
            categories={categories}
            cards={cards}
            onRefreshGlobal={reload}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesTab
            month={month}
            categories={categories}
            accounts={accounts}
            cards={cards}
            onRefresh={reload}
          />
        )}
      </main>

      <TransactionFormModal
        open={modalOpen}
        defaultMonth={month}
        editing={editingTx}
        categories={categories}
        accounts={accounts}
        cards={cards}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveTransaction}
      />
    </div>
  );
}
