import { Repeat } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { SaveRecurrencePayload } from '../../api/recurrences';
import type { SaveTransactionPayload } from '../../api/transactions';
import type {
  Account,
  Category,
  CreditCard,
  RecurrenceFrequency,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../../api/types';
import { Modal } from '../../components/Modal';
import { centsToInputValue, parseBrlInputToCents, todayDateKey } from '../../lib/format';

interface TransactionFormModalProps {
  open: boolean;
  defaultMonth: string;
  presetType?: TransactionType;
  presetRecurring?: boolean;
  editing: Transaction | null;
  categories: Category[];
  accounts: Account[];
  cards: CreditCard[];
  onClose: () => void;
  onSubmit: (payload: SaveTransactionPayload, editingId?: number) => Promise<void>;
  onSubmitRecurring: (payload: SaveRecurrencePayload) => Promise<void>;
}

export function TransactionFormModal({
  open,
  defaultMonth,
  presetType = 'expense',
  presetRecurring = false,
  editing,
  categories,
  accounts,
  cards,
  onClose,
  onSubmit,
  onSubmitRecurring,
}: TransactionFormModalProps) {
  const [description, setDescription] = useState('');
  const [type, setType] = useState<TransactionType>(presetType);
  const [amountInput, setAmountInput] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayDateKey);
  const [competenceMonth, setCompetenceMonth] = useState(defaultMonth);
  const [status, setStatus] = useState<TransactionStatus>('paid');
  const [categoryId, setCategoryId] = useState<string>('');
  const [accountId, setAccountId] = useState<string>('');
  const [creditCardId, setCreditCardId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [isRecurring, setIsRecurring] = useState(presetRecurring);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [endMonth, setEndMonth] = useState('');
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
      setIsRecurring(false);
      setFrequency('monthly');
      setEndMonth('');
    } else {
      setDescription('');
      setType(presetType);
      setAmountInput('');
      const today = todayDateKey();
      setTransactionDate(today.startsWith(defaultMonth) ? today : `${defaultMonth}-01`);
      setCompetenceMonth(defaultMonth);
      setStatus(presetRecurring ? 'pending' : 'paid');
      setCategoryId('');
      setAccountId('');
      setCreditCardId('');
      setNotes('');
      setIsRecurring(presetRecurring);
      setFrequency('monthly');
      setEndMonth('');
    }
  }, [open, editing, defaultMonth, presetType, presetRecurring]);

  const filteredCategories = categories.filter((cat) => cat.type === 'both' || cat.type === type);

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
      if (!editing && isRecurring) {
        const day = Number(transactionDate.slice(8, 10)) || 1;
        await onSubmitRecurring({
          description: description.trim(),
          type,
          amountCents,
          frequency,
          dayOfMonth: day,
          categoryId: categoryId ? Number(categoryId) : null,
          accountId: accountId ? Number(accountId) : null,
          creditCardId: creditCardId ? Number(creditCardId) : null,
          startMonth: competenceMonth,
          endMonth: endMonth.trim() || null,
          initialStatus: status,
        });
      } else {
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
      }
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
      title={
        editing
          ? 'Editar lançamento'
          : isRecurring
            ? 'Novo gasto / entrada recorrente'
            : 'Novo lançamento'
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div
            className="rounded-xl border px-3 py-2 text-xs"
            style={{
              borderColor: 'var(--app-expense)',
              color: 'var(--app-expense)',
              backgroundColor: 'var(--m-surface-card-hover)',
            }}
          >
            {error}
          </div>
        )}

        <div
          className="grid grid-cols-2 gap-1.5 rounded-[12px] p-1"
          style={{ backgroundColor: 'var(--m-surface-card-hover)' }}
        >
          <button
            type="button"
            onClick={() => setType('expense')}
            className="min-h-[40px] rounded-[10px] text-sm font-semibold transition-colors"
            style={{
              backgroundColor: type === 'expense' ? 'var(--app-expense)' : 'transparent',
              color: type === 'expense' ? '#ffffff' : 'var(--m-text-secondary)',
            }}
          >
            Saída
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            className="min-h-[40px] rounded-[10px] text-sm font-semibold transition-colors"
            style={{
              backgroundColor: type === 'income' ? 'var(--m-primary)' : 'transparent',
              color: type === 'income' ? 'var(--m-on-primary)' : 'var(--m-text-secondary)',
            }}
          >
            Entrada
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
            Descrição
          </label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isRecurring ? 'Ex: Aluguel, Internet, Salário...' : 'Ex: Supermercado, Salário...'}
            className="m-input"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Valor (R$)
            </label>
            <input
              type="text"
              required
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0,00"
              className="m-input tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              {isRecurring ? 'Status neste mês' : 'Status'}
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TransactionStatus)}
              className="m-input"
            >
              <option value="paid">{type === 'income' ? 'Recebido' : 'Pago'}</option>
              <option value="pending">Pendente / Previsto</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              {isRecurring ? 'Data / Dia de vencimento' : 'Data'}
            </label>
            <input
              type="date"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="m-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              {isRecurring ? 'Mês inicial' : 'Competência (fatura/mês)'}
            </label>
            <input
              type="month"
              required
              value={competenceMonth}
              onChange={(e) => setCompetenceMonth(e.target.value)}
              className="m-input"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Categoria
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="m-input"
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
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Conta (opcional)
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="m-input"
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
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Cartão de crédito (opcional)
            </label>
            <select
              value={creditCardId}
              onChange={(e) => setCreditCardId(e.target.value)}
              className="m-input"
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

        {!editing && (
          <div
            className="rounded-2xl border p-3.5"
            style={{
              borderColor: isRecurring ? 'var(--m-primary)' : 'var(--m-border)',
              backgroundColor: isRecurring
                ? 'var(--m-primary-container)'
                : 'var(--m-surface-card-hover)',
            }}
          >
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-xs font-semibold">
                <Repeat className="h-4 w-4 text-[var(--m-primary)]" aria-hidden="true" />
                Repetir automaticamente (gasto/entrada recorrente)
              </span>
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 accent-[var(--m-primary)]"
              />
            </label>

            {isRecurring && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--m-text-secondary)]">
                      Frequência
                    </label>
                    <select
                      value={frequency}
                      onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                      className="m-input"
                    >
                      <option value="monthly">Mensal (todo mês)</option>
                      <option value="yearly">Anual</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--m-text-secondary)]">
                      Mês final (opcional)
                    </label>
                    <input
                      type="month"
                      value={endMonth}
                      onChange={(e) => setEndMonth(e.target.value)}
                      className="m-input"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[var(--m-text-secondary)]">
                  Será lançado em <strong>{competenceMonth}</strong> e aparecerá automaticamente ao
                  avançar para os próximos meses.
                </p>
              </div>
            )}
          </div>
        )}

        {!isRecurring && (
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Observações (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes livres..."
              className="m-input"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="m-btn-secondary">
            Cancelar
          </button>
          <button type="submit" disabled={submitting} className="m-btn-primary">
            {submitting
              ? 'Salvando...'
              : editing
                ? 'Salvar alterações'
                : isRecurring
                  ? 'Salvar recorrência'
                  : 'Adicionar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
