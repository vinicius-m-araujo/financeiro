import {
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  Download,
  Eye,
  EyeOff,
  LayoutDashboard,
  Moon,
  PiggyBank,
  ReceiptText,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { formatMonthLabel, shiftMonth } from '../lib/format';

export type NavId =
  | 'overview'
  | 'transactions'
  | 'cards'
  | 'plans'
  | 'goals'
  | 'projection'
  | 'categories';

interface ShellProps {
  activeTab: NavId;
  onSelectTab: (tab: NavId) => void;
  month: string;
  onChangeMonth: (nextMonth: string) => void;
  dark: boolean;
  onToggleTheme: () => void;
  isPrivate: boolean;
  onTogglePrivacy: () => void;
  onQuickBackup: () => void;
  backupStatus?: 'idle' | 'saving' | 'saved';
  dbConnected: boolean;
  children: ReactNode;
}

const DESKTOP_NAV: Array<{ id: NavId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Visão geral', icon: LayoutDashboard },
  { id: 'transactions', label: 'Extrato', icon: ReceiptText },
  { id: 'cards', label: 'Cartões', icon: CreditCard },
  { id: 'plans', label: 'Planos', icon: ShoppingBag },
  { id: 'goals', label: 'Caixinhas', icon: PiggyBank },
  { id: 'projection', label: 'Projeção', icon: CalendarRange },
  { id: 'categories', label: 'Categorias & dados', icon: SlidersHorizontal },
];

const MOBILE_BOTTOM_NAV: Array<{ id: NavId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Início', icon: LayoutDashboard },
  { id: 'transactions', label: 'Extrato', icon: ReceiptText },
  { id: 'cards', label: 'Cartões', icon: CreditCard },
  { id: 'plans', label: 'Planos', icon: ShoppingBag },
  { id: 'goals', label: 'Caixinhas', icon: PiggyBank },
  { id: 'projection', label: 'Projeção', icon: CalendarRange },
];

export function Shell({
  activeTab,
  onSelectTab,
  month,
  onChangeMonth,
  dark,
  onToggleTheme,
  isPrivate,
  onTogglePrivacy,
  onQuickBackup,
  backupStatus = 'idle',
  dbConnected,
  children,
}: ShellProps) {
  return (
    <div className="flex min-h-screen flex-col lg:h-dvh lg:flex-row lg:overflow-hidden">
      {/* Sidebar Desktop (Stone Green Deep Forest) */}
      <aside
        className="hidden w-64 shrink-0 flex-col px-4 py-6 lg:flex"
        style={{
          backgroundColor: 'var(--m-sidebar-bg)',
          borderRight: '1px solid var(--m-sidebar-border)',
          color: 'var(--m-sidebar-text)',
        }}
      >
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="mb-6 flex items-center gap-3 px-2 text-left"
        >
          <span
            className="flex h-9 w-9 items-center justify-center rounded-[10px] font-brand text-base font-bold"
            style={{
              backgroundColor: 'var(--m-sidebar-logo-bg)',
              color: 'var(--m-sidebar-logo-fg)',
            }}
          >
            F
          </span>
          <div>
            <span
              className="font-brand block text-2xl font-medium tracking-tight leading-none"
              style={{ color: 'var(--m-sidebar-text)' }}
            >
              Financeiro
            </span>
            <span
              className="mt-1 block text-[11px] font-bold uppercase tracking-widest"
              style={{ color: 'var(--m-sidebar-muted)' }}
            >
              Pessoal · Local
            </span>
          </div>
        </button>

        {/* Seletor de Competência na Sidebar */}
        <div
          className="mb-5 flex items-center justify-between rounded-[12px] border px-2 py-1.5"
          style={{
            backgroundColor: 'var(--m-sidebar-pill-bg)',
            borderColor: 'var(--m-sidebar-border)',
          }}
        >
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(month, -1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-75"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span
            className="text-xs font-semibold capitalize"
            style={{ color: 'var(--m-sidebar-text)' }}
          >
            {formatMonthLabel(month)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(month, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-75"
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1" aria-label="Navegação principal">
          {DESKTOP_NAV.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className="flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 text-left text-sm transition-colors"
                style={{
                  backgroundColor: active ? 'var(--m-sidebar-active-bg)' : 'transparent',
                  color: active ? 'var(--m-sidebar-active-text)' : 'var(--m-sidebar-text)',
                  fontWeight: active ? 600 : 500,
                }}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div
          className="mt-auto flex flex-col gap-1 border-t pt-4"
          style={{ borderColor: 'var(--m-sidebar-divider)' }}
        >
          <button
            type="button"
            onClick={onQuickBackup}
            disabled={backupStatus === 'saving'}
            className="flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 text-sm font-medium hover:bg-[var(--m-sidebar-pill-bg)] disabled:opacity-60"
          >
            {backupStatus === 'saved' ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {backupStatus === 'saving'
                ? 'Gerando backup...'
                : backupStatus === 'saved'
                  ? 'Backup salvo!'
                  : 'Fazer backup'}
            </span>
          </button>

          <button
            type="button"
            onClick={onTogglePrivacy}
            aria-pressed={isPrivate}
            className="flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 text-sm font-medium hover:bg-[var(--m-sidebar-pill-bg)]"
          >
            {isPrivate ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isPrivate ? 'Mostrar valores' : 'Ocultar valores'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 text-sm font-medium hover:bg-[var(--m-sidebar-pill-bg)]"
          >
            {dark ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{dark ? 'Modo Claro' : 'Modo Escuro'}</span>
          </button>

          <div className="mt-1 flex items-center gap-2 px-3.5 py-1 text-xs opacity-75">
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dbConnected ? 'SQLite Local conectado' : 'Conectando...'}</span>
          </div>
        </div>
      </aside>

      {/* Header Mobile */}
      <header
        className="sticky top-0 z-20 flex items-center justify-between border-b px-4 py-2.5 lg:hidden"
        style={{
          backgroundColor: 'var(--m-surface-card)',
          borderColor: 'var(--m-border)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="flex h-9 w-9 items-center justify-center rounded-[10px] font-brand text-sm font-bold"
            style={{
              backgroundColor: 'var(--m-primary)',
              color: 'var(--m-on-primary)',
            }}
            aria-label="Início"
          >
            F
          </button>
          <div className="flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-medium" style={{ borderColor: 'var(--m-border)' }}>
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(month, -1))}
              className="p-0.5 text-[var(--m-text-secondary)]"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="min-w-24 text-center capitalize">{formatMonthLabel(month)}</span>
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(month, 1))}
              className="p-0.5 text-[var(--m-text-secondary)]"
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onQuickBackup}
            disabled={backupStatus === 'saving'}
            aria-label="Fazer backup"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
          >
            {backupStatus === 'saved' ? (
              <Check className="h-4 w-4 text-[var(--m-primary)]" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onTogglePrivacy}
            aria-label={isPrivate ? 'Mostrar valores' : 'Ocultar valores'}
            aria-pressed={isPrivate}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
          >
            {isPrivate ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={dark ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
          >
            {dark ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('categories')}
            aria-label="Categorias e CSV"
            className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[var(--m-surface-card-hover)]"
            style={{
              color:
                activeTab === 'categories' ? 'var(--m-primary)' : 'var(--m-text-secondary)',
            }}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 overflow-y-auto pb-24 lg:pb-8">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>

      {/* Bottom Navigation Mobile */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t px-1 py-1.5 lg:hidden"
        style={{
          backgroundColor: 'var(--m-surface-card)',
          borderColor: 'var(--m-border)',
          paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))',
        }}
      >
        {MOBILE_BOTTOM_NAV.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px]"
              style={{
                color: active ? 'var(--m-primary)' : 'var(--m-text-secondary)',
                fontWeight: active ? 600 : 500,
              }}
            >
              <span
                className="flex h-7 w-11 items-center justify-center rounded-full transition-colors"
                style={{
                  backgroundColor: active ? 'var(--m-primary-container)' : 'transparent',
                }}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
