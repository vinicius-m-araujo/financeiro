import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { Category, CategoryType } from '../api/types';

const QUICK_COLORS = [
  '#15803d',
  '#2bd576',
  '#0ea5e9',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f97316',
  '#f59e0b',
];

interface CategorySelectWithCreateProps {
  categories: Category[];
  value: string;
  onChange: (categoryId: string) => void;
  defaultType: CategoryType;
  onCreateCategory: (payload: {
    name: string;
    type: CategoryType;
    color: string;
  }) => Promise<Category>;
}

export function CategorySelectWithCreate({
  categories,
  value,
  onChange,
  defaultType,
  onCreateCategory,
}: CategorySelectWithCreateProps) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(QUICK_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleCategories = categories.filter(
    (cat) => defaultType === 'both' || cat.type === 'both' || cat.type === defaultType,
  );

  async function handleSaveInline() {
    const trimmed = newName.trim();
    if (!trimmed) {
      setError('Digite o nome da categoria.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const created = await onCreateCategory({
        name: trimmed,
        type: defaultType,
        color: newColor,
      });
      onChange(String(created.id));
      setNewName('');
      setCreating(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar categoria.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-[var(--m-text-secondary)]">
          Categoria
        </label>
        <button
          type="button"
          onClick={() => {
            setCreating((prev) => !prev);
            setError(null);
          }}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--m-primary)] hover:underline"
        >
          {creating ? (
            <>
              <X className="h-3 w-3" aria-hidden="true" /> Fechar
            </>
          ) : (
            <>
              <Plus className="h-3 w-3" aria-hidden="true" /> Nova categoria
            </>
          )}
        </button>
      </div>

      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="m-input"
      >
        <option value="">Sem categoria</option>
        {visibleCategories.map((cat) => (
          <option key={cat.id} value={cat.id}>
            {cat.name}
          </option>
        ))}
      </select>

      {creating && (
        <div
          className="mt-2 space-y-2.5 rounded-xl border p-3"
          style={{
            borderColor: 'var(--m-border-strong)',
            backgroundColor: 'var(--m-surface-card-hover)',
          }}
        >
          {error && <p className="text-[11px] text-[var(--app-expense)]">{error}</p>}

          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSaveInline();
                }
              }}
              placeholder="Nome da nova categoria..."
              className="m-input flex-1"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveInline()}
              className="m-btn-primary shrink-0 px-4"
            >
              {saving ? '...' : 'Criar'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setNewColor(color)}
                className={`h-5 w-5 rounded-full border-2 ${
                  newColor === color ? 'border-[var(--m-text-primary)] scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: color }}
                aria-label={`Cor ${color}`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
