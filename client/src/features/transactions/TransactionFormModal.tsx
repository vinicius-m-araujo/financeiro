import { useEffect, useState, type FormEvent } from 'react';
import type { SaveTransactionPayload } from '../../api/transactions';
import type {
  Account,
  Category,
  CreditCard,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../../api/types';
import { Modal } from '../../components/Modal';
import { centsToInputValue, parseBrlInputToCents, todayDateKey } from '../../lib/format';

interface TransactionFormModalProps {
  open: boolean;
  defaultMonth: string;
  editing: Transaction | null;
  categories: Category[];
  accounts: Account[];
  cards: CreditCard[];
  onClose: () => void;
  onSubmit: (payload: SaveTransactionPayload, editingId?: number) => Promise<void>;
}

export function TransactionFormModal({
  open,
  defaultMonth,
  editing,
  categories,
  accounts,
  cards,
  onClose,
  onSubmit,
}: TransactionFormModalProps) {
  const [description, setDescription] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayDateKey);
  const [competenceMonth, setCompetenceMonth] = useState(defaultMonth);
  const [status, setStatus] = useState<TransactionStatus>('paid');
  const [categoryId, setCategoryId] = useState<string>('');
  const [accountId, setAccountId] = useState<string>('');
  const [creditCardId, setCreditCardId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setDescription(editing.description);
      setType(editing.type);
      setAmountInput(centsToInputValue(editing.amountCents));
      setTransactionDate(editing.transactionDate);
      setCompetenceMonth(editing.competenceMonth);
      setStatus(editing.status);
      setCategoryId(editing.categoryId ? String(editing.categoryId) : '');
      setAccountId(editing.accountId ? String(editing.accountId) : '');
      setCreditCardId(editing.creditCardId ? String(editing.creditCardId) : '');
      setNotes(editing.notes ?? '');
    } else {
      setDescription('');
      setType('expense');
      setAmountInput('');
      const today = todayDateKey();
      setTransactionDate(today.startsWith(defaultMonth) ? today : `${defaultMonth}-01`);
      setCompetenceMonth(defaultMonth);
      setStatus('paid');
      setCategoryId('');
      setAccountId('');
      setCreditCardId('');
      setNotes('');
    }
  }, [open, editing, defaultMonth]);

  const filteredCategories = categories.filter(
    (cat) => cat.type === 'both' || cat.type === type,
  );

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const amountCents = parseBrlInputToCents(amountInput);
    if (!amountCents || amountCents <= 0) {
      setError('Informe um valor válido maior que zero (ex: 120,50).');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          description: description.trim(),
          type,
          amountCents,
          transactionDate,
          competenceMonth,
          status,
          categoryId: categoryId ? Number(categoryId) : null,
          accountId: accountId ? Number(accountId) : null,
          creditCardId: creditCardId ? Number(creditCardId) : null,
          notes: notes.trim() || null,
        },
        editing?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar lançamento.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar lançamento' : 'Novo lançamento'}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`rounded-lg py-1.5 text-sm font-medium transition-colors ${
              type === 'expense'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Saída (Despesa)
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            className={`rounded-lg py-1.5 text-sm font-medium transition-colors ${
              type === 'income'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Entrada (Receita)
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Descrição
          </label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex: Supermercado, Salário..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Valor (R$)
            </label>
            <input
              type="text"
              required
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0,00"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TransactionStatus)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="paid">{type === 'income' ? 'Recebido' : 'Pago'}</option>
              <option value="pending">Pendente / Previsto</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Data
            </label>
            <input
              type="date"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Mês de Competência
            </label>
            <input
              type="month"
              required
              value={competenceMonth}
              onChange={(e) => setCompetenceMonth(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Categoria
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Sem categoria</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Conta (opcional)
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Nenhuma</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {cards.length > 0 && type === 'expense' && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Cartão de crédito (opcional)
            </label>
            <select
              value={creditCardId}
              onChange={(e) => setCreditCardId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Sem cartão</option>
              {cards.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Observações (opcional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Detalhes livres..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? 'Salvando...' : editing ? 'Salvar alterações' : 'Adicionar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
