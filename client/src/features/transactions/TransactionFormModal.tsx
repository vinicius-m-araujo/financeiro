import { CreditCard as CardIcon, Repeat } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { CreateInstallmentPayload } from '../../api/installments';
import type { SaveRecurrencePayload } from '../../api/recurrences';
import type { SaveTransactionPayload } from '../../api/transactions';
import type {
  Account,
  Category,
  CategoryType,
  CreditCard,
  RecurrenceFrequency,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../../api/types';
import { CategorySelectWithCreate } from '../../components/CategorySelectWithCreate';
import { DatePickerField } from '../../components/DatePickerField';
import { Modal } from '../../components/Modal';
import { MonthPickerField } from '../../components/MonthPickerField';
import {
  centsToInputValue,
  formatBrlCurrencyInput,
  formatCents,
  parseBrlInputToCents,
  previewInvoiceMonth,
  shiftMonth,
  todayDateKey,
} from '../../lib/format';

type CreationMode = 'single' | 'installment' | 'recurring';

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
  onSubmitInstallment: (payload: CreateInstallmentPayload) => Promise<void>;
  onSubmitRecurring: (payload: SaveRecurrencePayload) => Promise<void>;
  onCreateCategory: (payload: {
    name: string;
    type: CategoryType;
    color: string;
  }) => Promise<Category>;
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
  onSubmitInstallment,
  onSubmitRecurring,
  onCreateCategory,
}: TransactionFormModalProps) {
  const [description, setDescription] = useState('');
  const [type, setType] = useState<TransactionType>(presetType);
  const [mode, setMode] = useState<CreationMode>(presetRecurring ? 'recurring' : 'single');
  const [amountInput, setAmountInput] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayDateKey);
  const [competenceMonth, setCompetenceMonth] = useState(defaultMonth);
  const [status, setStatus] = useState<TransactionStatus>('paid');
  const [categoryId, setCategoryId] = useState<string>('');
  const [accountId, setAccountId] = useState<string>('');
  const [creditCardId, setCreditCardId] = useState<string>('');
  const [notes, setNotes] = useState('');

  // Parcelamento
  const [installmentCount, setInstallmentCount] = useState('3');
  const [paidInstallmentsCount, setPaidInstallmentsCount] = useState('0');
  const [alignPaidInPast, setAlignPaidInPast] = useState(true);
  const [installmentAmountMode, setInstallmentAmountMode] = useState<'total' | 'installment'>('total');

  // Recorrência
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [endMonth, setEndMonth] = useState('');
  const [applyToFuture, setApplyToFuture] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setDescription(editing.description);
      setType(editing.type);
      setMode('single');
      setAmountInput(centsToInputValue(editing.amountCents));
      setTransactionDate(editing.transactionDate);
      setCompetenceMonth(editing.competenceMonth);
      setStatus(editing.status);
      setCategoryId(editing.categoryId ? String(editing.categoryId) : '');
      setAccountId(editing.accountId ? String(editing.accountId) : '');
      setCreditCardId(editing.creditCardId ? String(editing.creditCardId) : '');
      setNotes(editing.notes ?? '');
      setApplyToFuture(true);
    } else {
      setDescription('');
      setType(presetType);
      setMode(presetRecurring ? 'recurring' : 'single');
      setAmountInput('');
      const today = todayDateKey();
      setTransactionDate(today.startsWith(defaultMonth) ? today : `${defaultMonth}-01`);
      setCompetenceMonth(defaultMonth);
      setStatus(presetRecurring ? 'pending' : 'paid');
      setCategoryId('');
      setAccountId('');
      setCreditCardId('');
      setNotes('');
      setInstallmentCount('3');
      setPaidInstallmentsCount('0');
      setAlignPaidInPast(true);
      setInstallmentAmountMode('total');
      setFrequency('monthly');
      setEndMonth('');
    }
  }, [open, editing, defaultMonth, presetType, presetRecurring]);

  const parsedInputCents = parseBrlInputToCents(amountInput) ?? 0;
  const totalInstNum = Math.max(1, Number(installmentCount) || 1);
  const paidInstNum = Math.min(totalInstNum, Math.max(0, Number(paidInstallmentsCount) || 0));
  const parsedTotalCents =
    mode === 'installment' && installmentAmountMode === 'installment'
      ? parsedInputCents * totalInstNum
      : parsedInputCents;

  const selectedCard = creditCardId ? cards.find((c) => c.id === Number(creditCardId)) : null;
  const baseFirstMonth =
    selectedCard && mode === 'installment'
      ? previewInvoiceMonth(transactionDate, selectedCard.closingDay)
      : competenceMonth;
  const effectiveFirstMonth =
    paidInstNum > 0 && paidInstNum < totalInstNum && alignPaidInPast
      ? shiftMonth(competenceMonth, -paidInstNum)
      : baseFirstMonth;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const rawAmountCents = parseBrlInputToCents(amountInput);
    if (!rawAmountCents || rawAmountCents <= 0) {
      setError('Informe um valor válido maior que zero (ex: 120,50).');
      return;
    }
    const amountCents =
      !editing && mode === 'installment' && installmentAmountMode === 'installment'
        ? rawAmountCents * totalInstNum
        : rawAmountCents;

    if (mode === 'installment') {
      if (!Number.isInteger(totalInstNum) || totalInstNum < 1 || totalInstNum > 120) {
        setError('O número de parcelas deve estar entre 1 e 120.');
        return;
      }
      if (paidInstNum < 0 || paidInstNum > totalInstNum) {
        setError('A quantidade de parcelas já pagas não pode ser maior que o total.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (!editing && mode === 'recurring') {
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
      } else if (!editing && mode === 'installment') {
        await onSubmitInstallment({
          description: description.trim(),
          totalAmountCents: amountCents,
          installmentCount: totalInstNum,
          paidInstallmentsCount: paidInstNum,
          purchaseDate: transactionDate,
          creditCardId: creditCardId ? Number(creditCardId) : null,
          accountId: accountId ? Number(accountId) : null,
          categoryId: categoryId ? Number(categoryId) : null,
          firstCompetenceMonth: effectiveFirstMonth,
          notes: notes.trim() || null,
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
            ...(editing && editing.recurringRuleId !== null ? { applyToFuture } : {}),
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
          : mode === 'recurring'
            ? 'Novo lançamento recorrente'
            : mode === 'installment'
              ? 'Nova compra parcelada'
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
            onClick={() => {
              setType('income');
              if (mode === 'installment') setMode('single');
            }}
            className="min-h-[40px] rounded-[10px] text-sm font-semibold transition-colors"
            style={{
              backgroundColor: type === 'income' ? 'var(--m-primary)' : 'transparent',
              color: type === 'income' ? 'var(--m-on-primary)' : 'var(--m-text-secondary)',
            }}
          >
            Entrada
          </button>
        </div>

        {!editing && (
          <div
            className={`grid gap-1.5 rounded-[12px] p-1 ${
              type === 'expense' ? 'grid-cols-3' : 'grid-cols-2'
            }`}
            style={{ backgroundColor: 'var(--m-surface-card-hover)' }}
          >
            <button
              type="button"
              onClick={() => setMode('single')}
              className="min-h-[36px] rounded-[10px] text-xs font-semibold transition-colors"
              style={{
                backgroundColor: mode === 'single' ? 'var(--m-surface-card)' : 'transparent',
                color: mode === 'single' ? 'var(--m-text-primary)' : 'var(--m-text-secondary)',
              }}
            >
              À vista
            </button>
            {type === 'expense' && (
              <button
                type="button"
                onClick={() => setMode('installment')}
                className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-[10px] text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: mode === 'installment' ? 'var(--m-primary)' : 'transparent',
                  color: mode === 'installment' ? 'var(--m-on-primary)' : 'var(--m-text-secondary)',
                }}
              >
                <CardIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Parcelada
              </button>
            )}
            <button
              type="button"
              onClick={() => setMode('recurring')}
              className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-[10px] text-xs font-semibold transition-colors"
              style={{
                backgroundColor: mode === 'recurring' ? 'var(--m-primary)' : 'transparent',
                color: mode === 'recurring' ? 'var(--m-on-primary)' : 'var(--m-text-secondary)',
              }}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              Recorrente
            </button>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
            Descrição
          </label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              mode === 'recurring'
                ? 'Ex: Aluguel, Internet, Salário...'
                : mode === 'installment'
                  ? 'Ex: Geladeira, Celular, Curso...'
                  : 'Ex: Supermercado, Salário...'
            }
            className="m-input"
          />
        </div>

        {!editing && mode === 'installment' && (
          <div
            className="grid grid-cols-2 gap-1.5 rounded-[12px] p-1"
            style={{ backgroundColor: 'var(--m-surface-card-hover)' }}
          >
            <button
              type="button"
              onClick={() => setInstallmentAmountMode('total')}
              className="min-h-[34px] rounded-[10px] text-xs font-semibold transition-colors"
              style={{
                backgroundColor:
                  installmentAmountMode === 'total' ? 'var(--m-surface-card)' : 'transparent',
                color:
                  installmentAmountMode === 'total'
                    ? 'var(--m-text-primary)'
                    : 'var(--m-text-secondary)',
              }}
            >
              Informar valor total
            </button>
            <button
              type="button"
              onClick={() => setInstallmentAmountMode('installment')}
              className="min-h-[34px] rounded-[10px] text-xs font-semibold transition-colors"
              style={{
                backgroundColor:
                  installmentAmountMode === 'installment' ? 'var(--m-surface-card)' : 'transparent',
                color:
                  installmentAmountMode === 'installment'
                    ? 'var(--m-text-primary)'
                    : 'var(--m-text-secondary)',
              }}
            >
              Informar valor da parcela
            </button>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              {mode === 'installment'
                ? installmentAmountMode === 'installment'
                  ? 'Valor da parcela (R$)'
                  : 'Valor total (R$)'
                : 'Valor (R$)'}
            </label>
            <div className="relative">
              <span
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--m-text-secondary)]"
                aria-hidden="true"
              >
                R$
              </span>
              <input
                type="text"
                required
                inputMode="numeric"
                value={amountInput}
                onChange={(e) => setAmountInput(formatBrlCurrencyInput(e.target.value))}
                placeholder="0,00"
                style={{ paddingLeft: '2.5rem', fontSize: '1rem' }}
                className="m-input font-semibold tracking-tight tabular-nums"
              />
            </div>
          </div>

          {mode === 'installment' ? (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                  Parcelas
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  required
                  value={installmentCount}
                  onChange={(e) => setInstallmentCount(e.target.value)}
                  className="m-input tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                  Já pagas
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalInstNum}
                  value={paidInstallmentsCount}
                  onChange={(e) => setPaidInstallmentsCount(e.target.value)}
                  className="m-input tabular-nums"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                {mode === 'recurring' ? 'Status neste mês' : 'Status'}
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
          )}
        </div>

        {!editing && mode === 'installment' && (
          <div
            className="space-y-2 rounded-2xl border p-3.5 text-xs"
            style={{
              borderColor: 'var(--m-primary)',
              backgroundColor: 'var(--m-primary-container)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
              <span>
                {installmentAmountMode === 'installment'
                  ? `${totalInstNum}x de ${formatCents(parsedInputCents)} · Total: ${formatCents(parsedTotalCents)}`
                  : `${totalInstNum}x de ~${formatCents(Math.round(parsedTotalCents / totalInstNum))}`}
              </span>
              <span className="text-[var(--m-text-secondary)]">
                1ª parcela: {effectiveFirstMonth} · Última:{' '}
                {shiftMonth(effectiveFirstMonth, totalInstNum - 1)}
              </span>
            </div>

            {paidInstNum > 0 && (
              <>
                <p className="text-[var(--m-text-secondary)]">
                  {paidInstNum === totalInstNum
                    ? `Todas as ${totalInstNum} parcelas serão registradas como pagas.`
                    : `Parcelas 1/${totalInstNum} a ${paidInstNum}/${totalInstNum} pagas · ${paidInstNum + 1}/${totalInstNum} a ${totalInstNum}/${totalInstNum} pendentes (${shiftMonth(effectiveFirstMonth, paidInstNum)} a ${shiftMonth(effectiveFirstMonth, totalInstNum - 1)}).`}
                </p>
                {paidInstNum < totalInstNum && (
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[var(--m-text-primary)]">
                    <input
                      type="checkbox"
                      checked={alignPaidInPast}
                      onChange={(e) => setAlignPaidInPast(e.target.checked)}
                      className="h-4 w-4 accent-[var(--m-primary)]"
                    />
                    Parcelas já pagas foram em meses anteriores (próxima pendente em{' '}
                    {competenceMonth})
                  </label>
                )}
              </>
            )}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <DatePickerField
            label={
              mode === 'recurring'
                ? 'Data / Dia de vencimento'
                : mode === 'installment'
                  ? 'Data da compra'
                  : 'Data'
            }
            value={transactionDate}
            onChange={setTransactionDate}
          />

          <MonthPickerField
            label={
              mode === 'recurring'
                ? 'Mês inicial'
                : mode === 'installment' && paidInstNum > 0 && paidInstNum < totalInstNum && alignPaidInPast
                  ? 'Mês da próxima parcela'
                  : 'Competência (fatura/mês)'
            }
            value={competenceMonth}
            onChange={setCompetenceMonth}
          />
        </div>

        <CategorySelectWithCreate
          categories={categories}
          value={categoryId}
          onChange={setCategoryId}
          defaultType={type}
          onCreateCategory={onCreateCategory}
        />

        <div className="grid gap-3 sm:grid-cols-2">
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

          {type === 'expense' && (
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
        </div>

        {!editing && mode === 'recurring' && (
          <div
            className="space-y-3 rounded-2xl border p-3.5"
            style={{
              borderColor: 'var(--m-primary)',
              backgroundColor: 'var(--m-primary-container)',
            }}
          >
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
              <MonthPickerField
                label="Mês final (opcional)"
                value={endMonth}
                onChange={setEndMonth}
                placeholder="Sem fim"
                clearable
              />
            </div>
            <p className="text-[11px] text-[var(--m-text-secondary)]">
              Será lançado em <strong>{competenceMonth}</strong> e aparecerá automaticamente ao
              avançar para os próximos meses.
            </p>
          </div>
        )}

        {editing && editing.recurringRuleId !== null && (
          <div className="rounded-xl border border-[var(--m-primary)]/30 bg-[var(--m-primary)]/5 p-3">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs">
              <input
                type="checkbox"
                checked={applyToFuture}
                onChange={(e) => setApplyToFuture(e.target.checked)}
                className="mt-0.5 rounded border-[var(--m-border)]"
              />
              <div>
                <span className="font-semibold text-[var(--m-text)]">
                  Aplicar alterações também aos próximos meses pendentes
                </span>
                <p className="mt-0.5 text-[11px] text-[var(--m-text-secondary)]">
                  Atualiza o modelo da recorrência e todos os lançamentos futuros ainda em aberto a
                  partir de <strong>{competenceMonth}</strong> (meses já pagos não são alterados).
                </p>
              </div>
            </label>
          </div>
        )}

        {mode !== 'recurring' && (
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
                : mode === 'recurring'
                  ? 'Salvar recorrência'
                  : mode === 'installment'
                    ? `Gerar ${totalInstNum} parcelas`
                    : 'Adicionar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
