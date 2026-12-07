import {
  ArrowDownCircle,
  ArrowUpCircle,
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
import { currentMonthKey, formatCents, formatMonthLabel, shiftMonth } from './lib/format';

interface OverviewResponse {
  month: string;
  summary: {
    realizedIncomeCents: number;
    projectedIncomeCents: number;
    realizedExpenseCents: number;
    projectedExpenseCents: number;
    realizedBalanceCents: number;
    projectedBalanceCents: number;
  };
  counts: {
    categories: number;
    creditCards: number;
    purchasePlans: number;
    monthTransactions: number;
  };
}

interface HealthResponse {
  status: string;
  database: string;
}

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
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('financeiro:theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    Promise.all([
      fetch('/api/health').then((res) => res.json() as Promise<HealthResponse>),
      fetch(`/api/overview?month=${encodeURIComponent(month)}`).then(
        (res) => res.json() as Promise<OverviewResponse>,
      ),
    ])
      .then(([healthData, overviewData]) => {
        if (cancelled) return;
        setHealth(healthData);
        setOverview(overviewData);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Não foi possível conectar à API local.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [month]);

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
            <p className="mt-2 text-2xl font-semibold">
              {formatCents(overview?.summary.realizedBalanceCents ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Projetado: {formatCents(overview?.summary.projectedBalanceCents ?? 0)}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Ambiente Day 0 pronto</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Estrutura inicial ativa em um único container (Hono + React + SQLite).
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <Database className="h-3.5 w-3.5" />
              SQLite: {health?.database === 'connected' ? 'Conectado' : 'Verificando...'}
            </span>
          </div>

          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">Categorias base</p>
              <p className="mt-1 text-lg font-semibold">{overview?.counts.categories ?? 0}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">Lançamentos no mês</p>
              <p className="mt-1 text-lg font-semibold">{overview?.counts.monthTransactions ?? 0}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">Cartões cadastrados</p>
              <p className="mt-1 text-lg font-semibold">{overview?.counts.creditCards ?? 0}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">Planos de compras</p>
              <p className="mt-1 text-lg font-semibold">{overview?.counts.purchasePlans ?? 0}</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
