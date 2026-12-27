import { FastForward } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  advanceInstallments,
  fetchInstallmentGroupDetail,
  type InstallmentGroupDetail,
} from '../../api/installments';
import { Modal } from '../../components/Modal';
import { MoneyValue } from '../../components/MoneyValue';
import { MonthPickerField } from '../../components/MonthPickerField';
import { formatMonthLabel, parseBrlInputToCents } from '../../lib/format';

interface AdvanceInstallmentModalProps {
  open: boolean;
  groupId: number | null;
  defaultMonth: string;
  initialCount?: number;
  initialTransactionIds?: number[];
  safeAvailableCents?: number;
  isPrivate?: boolean;
  onClose: () => void;
  onAdvanced: () => Promise<void>;
}

type SelectionMode = 'last' | 'next' | 'manual';

export function AdvanceInstallmentModal({
  open,
  groupId,
  defaultMonth,
  initialCount,
  initialTransactionIds,
  safeAvailableCents,
  isPrivate = false,
  onClose,
  onAdvanced,
}: AdvanceInstallmentModalProps) {
  const [detail, setDetail] = useState<InstallmentGroupDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [targetMonth, setTargetMonth] = useState(defaultMonth);
  const [mode, setMode] = useState<SelectionMode>('last');
  const [count, setCount] = useState('1');
  const [manualIds, setManualIds] = useState<number[]>([]);
  const [discountInput, setDiscountInput] = useState('');
  const [markAsPaid, setMarkAsPaid] = useState(true);

  useEffect(() => {
    if (!open || groupId === null) {
      setDetail(null);
      setError(null);
      return;
    }

    setTargetMonth(defaultMonth);
    setDiscountInput('');
    setMarkAsPaid(true);
    setError(null);
    if (initialTransactionIds && initialTransactionIds.length > 0) {
      setMode('last');
      setCount(String(initialTransactionIds.length));
      setManualIds(initialTransactionIds);
    } else {
      setMode('last');
      setCount(String(initialCount ?? 1));
      setManualIds([]);
    }

    let cancelled = false;
    setLoading(true);
    fetchInstallmentGroupDetail(groupId, defaultMonth)
      .then((data) => {
        if (cancelled) return;
        setDetail(data);
        const pendingCount = data.summary.futurePendingCount > 0
          ? data.summary.futurePendingCount
          : data.summary.pendingCount;
        if (!initialCount && !initialTransactionIds) {
          setCount(String(Math.min(1, Math.max(1, pendingCount))));
        } else if (initialCount) {
          setCount(String(Math.min(initialCount, Math.max(1, pendingCount))));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Erro ao carregar parcelas.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, groupId, defaultMonth, initialCount, initialTransactionIds]);

  const pendingTransactions = useMemo(
    () => (detail?.transactions ?? []).filter((tx) => tx.status === 'pending'),
    [detail],
  );

  const futurePendingTransactions = useMemo(
    () => pendingTransactions.filter((tx) => tx.competenceMonth > targetMonth),
    [pendingTransactions, targetMonth],
  );

  const autoPool = futurePendingTransactions.length > 0
    ? futurePendingTransactions
    : pendingTransactions;

  const selectedTransactions = useMemo(() => {
    if (mode === 'manual') {
      const set = new Set(manualIds);
      return pendingTransactions.filter((tx) => set.has(tx.id));
    }

    const numericCount = Math.max(1, Math.min(Number(count) || 1, autoPool.length || 1));
    if (mode === 'last') {
      return [...autoPool]
        .sort(
          (a, b) =>
            b.competenceMonth.localeCompare(a.competenceMonth) ||
            (b.installmentNumber ?? 0) - (a.installmentNumber ?? 0),
        )
        .slice(0, numericCount)
        .sort((a, b) => (a.installmentNumber ?? 0) - (b.installmentNumber ?? 0));
    }

    return [...autoPool]
      .sort(
        (a, b) =>
          a.competenceMonth.localeCompare(b.competenceMonth) ||
          (a.installmentNumber ?? 0) - (b.installmentNumber ?? 0),
      )
      .slice(0, numericCount);
  }, [mode, manualIds, pendingTransactions, autoPool, count]);

  const totalOriginalCents = selectedTransactions.reduce((sum, tx) => sum + tx.amountCents, 0);
  const parsedDiscount = discountInput.trim() ? parseBrlInputToCents(discountInput) : 0;
  const discountCents = parsedDiscount !== null && parsedDiscount > 0 ? parsedDiscount : 0;
  const finalCents = Math.max(0, totalOriginalCents - discountCents);
  const remainingAfterSafe =
    safeAvailableCents !== undefined ? safeAvailableCents - finalCents : null;

  function toggleManualId(id: number) {
    setManualIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (groupId === null || selectedTransactions.length === 0) return;

    if (discountInput.trim() && (parsedDiscount === null || parsedDiscount < 0)) {
      setError('Informe um desconto válido ou deixe em branco.');
      return;
    }
    if (discountCents >= totalOriginalCents) {
      setError('O desconto deve ser menor que o valor total das parcelas selecionadas.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await advanceInstallments(groupId, {
        targetMonth,
        strategy: mode === 'next' ? 'next' : 'last',
        count: mode === 'manual' ? undefined : selectedTransactions.length,
        transactionIds: mode === 'manual' ? selectedTransactions.map((tx) => tx.id) : undefined,
        markAsPaid,
        discountCents,
      });
      await onAdvanced();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adiantar parcelas.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={detail ? `Adiantar parcelas · ${detail.group.description}` : 'Adiantar parcelas'}
    >
      {loading ? (
        <div className="space-y-3 py-2">
          <div className="m-skeleton h-10 w-full" />
          <div className="m-skeleton h-24 w-full" />
        </div>
      ) : !detail ? (
        <p className="py-4 text-sm text-[var(--m-text-secondary)]">
          {error ?? 'Não foi possível carregar os detalhes deste parcelamento.'}
        </p>
      ) : pendingTransactions.length === 0 ? (
        <p className="py-4 text-sm text-[var(--m-text-secondary)]">
          Todas as parcelas desta compra já foram pagas.
        </p>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error && (
            <div
              className="rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: 'var(--app-expense)', color: 'var(--app-expense)' }}
            >
              {error}
            </div>
          )}

          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs"
            style={{ backgroundColor: 'var(--m-surface-subtle)' }}
          >
            <span className="text-[var(--m-text-secondary)]">
              Progresso:{' '}
              <strong className="text-[var(--m-text-primary)]">
                {detail.summary.paidCount}/{detail.group.installmentCount} pagas
              </strong>
            </span>
            <span className="text-[var(--m-text-secondary)]">
              Restante:{' '}
              <strong className="text-[var(--m-text-primary)]">
                <MoneyValue cents={detail.summary.remainingAmountCents} hidden={isPrivate} />
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'last', label: 'Últimas primeiro' },
                { id: 'next', label: 'Próximas' },
                { id: 'manual', label: 'Escolher' },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  setMode(option.id);
                  if (option.id === 'manual' && manualIds.length === 0) {
                    setManualIds(selectedTransactions.map((tx) => tx.id));
                  }
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  mode === option.id
                    ? 'border-[var(--m-primary)] bg-[var(--m-primary-container)] text-[var(--m-primary)]'
                    : 'border-[var(--m-border)] text-[var(--m-text-secondary)] hover:text-[var(--m-text-primary)]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {mode === 'manual' ? (
            <div
              className="max-h-48 divide-y overflow-y-auto rounded-xl border px-3"
              style={{ borderColor: 'var(--m-border)' }}
            >
              {pendingTransactions.map((tx) => {
                const checked = manualIds.includes(tx.id);
                return (
                  <label
                    key={tx.id}
                    className="flex cursor-pointer items-center justify-between gap-3 py-2.5 text-sm"
                    style={{ borderColor: 'var(--m-border)' }}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleManualId(tx.id)}
                        className="h-4 w-4 accent-[var(--m-primary)]"
                      />
                      <span>
                        <strong className="font-medium">
                          {tx.installmentNumber}/{detail.group.installmentCount}
                        </strong>{' '}
                        <span className="text-xs text-[var(--m-text-secondary)]">
                          · {formatMonthLabel(tx.competenceMonth)}
                        </span>
                      </span>
                    </span>
                    <span className="text-xs font-semibold tabular-nums">
                      <MoneyValue cents={tx.amountCents} hidden={isPrivate} />
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                  Quantidade de parcelas
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, autoPool.length)}
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                  className="m-input tabular-nums"
                />
                <p className="mt-1 text-[11px] text-[var(--m-text-muted)]">
                  Até {autoPool.length} disponível(is)
                </p>
              </div>
              <MonthPickerField
                label="Mês de alocação"
                value={targetMonth}
                onChange={setTargetMonth}
              />
            </div>
          )}

          {mode === 'manual' && (
            <MonthPickerField
              label="Mês de alocação"
              value={targetMonth}
              onChange={setTargetMonth}
            />
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Desconto (R$, opcional)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="0,00"
                className="m-input tabular-nums"
              />
            </div>

            <label className="mt-5 flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--m-text-primary)]">
              <input
                type="checkbox"
                checked={markAsPaid}
                onChange={(e) => setMarkAsPaid(e.target.checked)}
                className="h-4 w-4 accent-[var(--m-primary)]"
              />
              Marcar como paga agora
            </label>
          </div>

          <div
            className="space-y-2 rounded-xl border p-3.5 text-xs"
            style={{
              borderColor: 'var(--m-border)',
              backgroundColor: 'var(--m-surface-card)',
            }}
          >
            <div className="flex justify-between text-[var(--m-text-secondary)]">
              <span>Parcelas selecionadas ({selectedTransactions.length})</span>
              <span className="tabular-nums">
                {selectedTransactions
                  .map((tx) => `${tx.installmentNumber}/${detail.group.installmentCount}`)
                  .join(', ') || '—'}
              </span>
            </div>
            <div className="flex justify-between text-[var(--m-text-secondary)]">
              <span>Total original</span>
              <span className="tabular-nums">
                <MoneyValue cents={totalOriginalCents} hidden={isPrivate} />
              </span>
            </div>
            {discountCents > 0 && (
              <div className="flex justify-between text-[var(--app-income)]">
                <span>Desconto</span>
                <span className="tabular-nums">
                  -<MoneyValue cents={discountCents} hidden={isPrivate} />
                </span>
              </div>
            )}
            <div
              className="flex justify-between border-t pt-2 text-sm font-semibold"
              style={{ borderColor: 'var(--m-border)' }}
            >
              <span>Valor final</span>
              <span className="tabular-nums text-[var(--m-primary)]">
                <MoneyValue cents={finalCents} hidden={isPrivate} />
              </span>
            </div>
            {remainingAfterSafe !== null && (
              <div className="pt-1 text-[11px] text-[var(--m-text-secondary)]">
                <span>
                  Folga segura após adiantar:{' '}
                  <strong
                    className={
                      remainingAfterSafe < 0
                        ? 'text-[var(--app-expense)]'
                        : 'text-[var(--app-income)]'
                    }
                  >
                    <MoneyValue cents={remainingAfterSafe} signed hidden={isPrivate} />
                  </strong>
                </span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="m-btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || selectedTransactions.length === 0}
              className="m-btn-primary disabled:opacity-60"
            >
              <FastForward className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Adiantando...' : 'Confirmar adiantamento'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
