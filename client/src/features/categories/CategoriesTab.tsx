import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { createAccount, deleteAccount, updateAccount } from '../../api/accounts';
import { createCategory, deleteCategory, updateCategory } from '../../api/categories';
import type { Account, AccountType, Category, CategoryType, CreditCard } from '../../api/types';
import { ImportExportPanel } from './ImportExportPanel';

interface CategoriesTabProps {
  month: string;
  categories: Category[];
  accounts: Account[];
  cards: CreditCard[];
  onRefresh: () => Promise<void>;
}

const PRESET_COLORS = [
  '#15803d',
  '#2bd576',
  '#0ea5e9',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#64748b',
];

const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
  expense: 'Despesa',
  income: 'Receita',
  both: 'Ambos',
};

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  checking: 'Conta corrente',
  wallet: 'Carteira',
  savings: 'Reserva',
  other: 'Outro',
};

export function CategoriesTab({
  month,
  categories,
  accounts,
  cards,
  onRefresh,
}: CategoriesTabProps) {
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<CategoryType>('expense');
  const [catColor, setCatColor] = useState(PRESET_COLORS[0]);
  const [editingCatId, setEditingCatId] = useState<number | null>(null);

  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('checking');
  const [accColor, setAccColor] = useState('#15803d');
  const [error, setError] = useState<string | null>(null);

  async function handleSaveCategory(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      if (editingCatId) {
        await updateCategory(editingCatId, { name: catName, type: catType, color: catColor });
      } else {
        await createCategory({ name: catName, type: catType, color: catColor });
      }
      setCatName('');
      setEditingCatId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar categoria.');
    }
  }

  async function handleDeleteCategory(id: number) {
    setError(null);
    try {
      await deleteCategory(id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao remover categoria.');
    }
  }

  async function handleSaveAccount(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await createAccount({ name: accName, type: accType, color: accColor });
      setAccName('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar conta.');
    }
  }

  async function handleToggleArchiveAccount(account: Account) {
    setError(null);
    try {
      await updateAccount(account.id, { isArchived: !account.isArchived });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar conta.');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          className="m-card px-4 py-3 text-sm"
          style={{ borderColor: 'var(--app-expense)', color: 'var(--app-expense)' }}
        >
          {error}
        </div>
      )}

      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--m-primary)]">
          Organização &amp; Portabilidade
        </p>
        <h1 className="font-brand mt-0.5 text-2xl font-bold tracking-tight">
          Categorias, Contas &amp; CSV
        </h1>
        <p className="mt-0.5 text-sm text-[var(--m-text-secondary)]">
          Personalize suas categorias, contas opcionais e importe extratos ou faça backup.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="m-card p-5 sm:p-6">
          <h2 className="font-brand text-base font-semibold">Categorias Personalizadas</h2>
          <p className="mt-0.5 text-xs text-[var(--m-text-secondary)]">
            Crie ou edite livremente as categorias dos seus lançamentos.
          </p>

          <form onSubmit={(e) => void handleSaveCategory(e)} className="mt-4 space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Nome da categoria"
                className="m-input sm:col-span-2"
              />
              <select
                value={catType}
                onChange={(e) => setCatType(e.target.value as CategoryType)}
                className="m-input"
              >
                <option value="expense">Despesa</option>
                <option value="income">Receita</option>
                <option value="both">Ambos</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setCatColor(color)}
                    className={`h-6 w-6 rounded-full border-2 ${
                      catColor === color
                        ? 'border-[var(--m-text-primary)] scale-110'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Cor ${color}`}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatName('');
                    }}
                    className="m-btn-secondary"
                  >
                    Cancelar
                  </button>
                )}
                <button type="submit" className="m-btn-primary">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {editingCatId ? 'Salvar' : 'Adicionar'}
                </button>
              </div>
            </div>
          </form>

          <ul className="mt-4 divide-y" style={{ borderColor: 'var(--m-border)' }}>
            {categories.map((cat) => (
              <li
                key={cat.id}
                className="flex items-center justify-between py-2.5"
                style={{ borderColor: 'var(--m-border)' }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span className="text-sm font-medium">{cat.name}</span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: 'var(--m-surface-subtle)',
                      color: 'var(--m-text-secondary)',
                    }}
                  >
                    {CATEGORY_TYPE_LABELS[cat.type]}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setCatName(cat.name);
                      setCatType(cat.type);
                      setCatColor(cat.color);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
                    aria-label="Editar categoria"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCategory(cat.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                    aria-label="Excluir categoria"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="m-card p-5 sm:p-6">
          <h2 className="font-brand text-base font-semibold">Contas (Opcional)</h2>
          <p className="mt-0.5 text-xs text-[var(--m-text-secondary)]">
            Organize onde o dinheiro entra ou sai (ex: Conta principal, Carteira), sem travar o mês.
          </p>

          <form onSubmit={(e) => void handleSaveAccount(e)} className="mt-4 space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="Ex: Conta Principal, Carteira..."
                className="m-input sm:col-span-2"
              />
              <select
                value={accType}
                onChange={(e) => setAccType(e.target.value as AccountType)}
                className="m-input"
              >
                <option value="checking">Conta corrente</option>
                <option value="wallet">Carteira</option>
                <option value="savings">Reserva</option>
                <option value="other">Outro</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <input
                type="color"
                value={accColor}
                onChange={(e) => setAccColor(e.target.value)}
                className="h-10 w-14 cursor-pointer rounded-xl border bg-transparent p-1"
                style={{ borderColor: 'var(--m-border-strong)' }}
                aria-label="Cor da conta"
              />
              <button type="submit" className="m-btn-primary">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Adicionar conta
              </button>
            </div>
          </form>

          <ul className="mt-4 divide-y" style={{ borderColor: 'var(--m-border)' }}>
            {accounts.length === 0 ? (
              <li className="py-6 text-center text-xs text-[var(--m-text-secondary)]">
                Nenhuma conta cadastrada ainda.
              </li>
            ) : (
              accounts.map((acc) => (
                <li
                  key={acc.id}
                  className="flex items-center justify-between py-2.5"
                  style={{ borderColor: 'var(--m-border)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: acc.color }} />
                    <span className="text-sm font-medium">{acc.name}</span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--m-surface-subtle)',
                        color: 'var(--m-text-secondary)',
                      }}
                    >
                      {ACCOUNT_TYPE_LABELS[acc.type]}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleToggleArchiveAccount(acc)}
                      className="rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
                    >
                      {acc.isArchived ? 'Reativar' : 'Arquivar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteAccount(acc.id).then(onRefresh)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                      aria-label="Excluir conta"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>

      <ImportExportPanel
        month={month}
        categories={categories}
        accounts={accounts}
        cards={cards}
        onImported={onRefresh}
      />
    </div>
  );
}
