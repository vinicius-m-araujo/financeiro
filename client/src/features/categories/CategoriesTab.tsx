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
  '#10b981',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#14b8a6',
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
  savings: 'Reserva / Poupança',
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
  const [accColor, setAccColor] = useState('#0ea5e9');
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
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold">Categorias Personalizadas</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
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
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 sm:col-span-2"
              />
              <select
                value={catType}
                onChange={(e) => setCatType(e.target.value as CategoryType)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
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
                      catColor === color ? 'border-slate-900 dark:border-white' : 'border-transparent'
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
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {editingCatId ? 'Salvar' : 'Adicionar'}
                </button>
              </div>
            </div>
          </form>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="text-sm font-medium">{cat.name}</span>
                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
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
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                    aria-label="Editar categoria"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCategory(cat.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                    aria-label="Excluir categoria"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold">Contas (Opcional)</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Organize onde o dinheiro entra ou sai (ex: Nubank, Carteira), sem travar o mês.
          </p>

          <form onSubmit={(e) => void handleSaveAccount(e)} className="mt-4 space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="Ex: Nubank, Carteira..."
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 sm:col-span-2"
              />
              <select
                value={accType}
                onChange={(e) => setAccType(e.target.value as AccountType)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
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
                className="h-8 w-12 cursor-pointer rounded-lg border border-slate-200 bg-transparent dark:border-slate-700"
                aria-label="Cor da conta"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar conta
              </button>
            </div>
          </form>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {accounts.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                Nenhuma conta cadastrada ainda.
              </p>
            ) : (
              accounts.map((acc) => (
                <div key={acc.id} className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: acc.color }}
                    />
                    <span className="text-sm font-medium">{acc.name}</span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {ACCOUNT_TYPE_LABELS[acc.type]}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleToggleArchiveAccount(acc)}
                      className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {acc.isArchived ? 'Reativar' : 'Arquivar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteAccount(acc.id).then(onRefresh)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      aria-label="Excluir conta"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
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
