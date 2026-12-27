import { ArrowDownLeft, ArrowUpRight, History, PiggyBank, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  createSavingsBox,
  deleteSavingsBox,
  fetchSavingsMovements,
  recordSavingsMovement,
  type SavingsBox,
  type SavingsBoxMovement,
  type SavingsMovementType,
} from '../../api/savings-boxes';
import { DatePickerField } from '../../components/DatePickerField';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { MoneyValue } from '../../components/MoneyValue';
import { MonthPickerField } from '../../components/MonthPickerField';
import { formatDateBr, parseBrlInputToCents, todayDateKey } from '../../lib/format';

type DepositMode = 'planned' | 'extra';
const EXTRA_QUICK_AMOUNTS_CENTS = [5000, 10000, 20000, 50000];

interface SavingsBoxesTabProps {
  isPrivate: boolean;
  boxes: SavingsBox[];
  totalSavedCents: number;
  totalTargetCents: number;
  onRefresh: () => Promise<void>;
}

const BOX_COLORS = ['#15803d', '#0ea5e9', '#6366f1', '#8b5cf6', '#f59e0b', '#ec4899'];

function addMonthsClient(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const totalMonths = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`;
}

export function SavingsBoxesTab({
  isPrivate,
  boxes,
  totalSavedCents,
  totalTargetCents,
  onRefresh,
}: SavingsBoxesTabProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [movementTarget, setMovementTarget] = useState<{
    box: SavingsBox;
    type: SavingsMovementType;
  } | null>(null);
  const [historyTarget, setHistoryTarget] = useState<{
    box: SavingsBox;
    movements: SavingsBoxMovement[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form nova caixinha
  const [name, setName] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [initialInput, setInitialInput] = useState('');
  const [monthlyInput, setMonthlyInput] = useState('');
  const [createRecurring, setCreateRecurring] = useState(false);
  const [targetMonth, setTargetMonth] = useState('');
  const [color, setColor] = useState(BOX_COLORS[0]);
  const [notes, setNotes] = useState('');

  // Form reserva de emergência
  const [emMonthlyIncome, setEmMonthlyIncome] = useState('3000,00');
  const [emMonths, setEmMonths] = useState('6');
  const [emInitial, setEmInitial] = useState('');
  const [emContribution, setEmContribution] = useState('500,00');

  // Form aporte/resgate
  const [depositMode, setDepositMode] = useState<DepositMode>('planned');
  const [movAmountInput, setMovAmountInput] = useState('');
  const [movDate, setMovDate] = useState(todayDateKey);
  const [movNotes, setMovNotes] = useState('');
  const [movCreateTransaction, setMovCreateTransaction] = useState(true);

  async function handleCreateBox(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const targetAmountCents = parseBrlInputToCents(targetInput);
    if (!targetAmountCents || targetAmountCents <= 0) {
      setError('Informe um valor de meta válido maior que zero.');
      return;
    }

    const initialAmountCents = initialInput.trim() ? parseBrlInputToCents(initialInput) : 0;
    if (initialAmountCents === null || initialAmountCents < 0) {
      setError('Informe um saldo inicial válido ou deixe vazio.');
      return;
    }

    const monthlyContributionCents = monthlyInput.trim()
      ? parseBrlInputToCents(monthlyInput)
      : null;
    if (monthlyInput.trim() && (!monthlyContributionCents || monthlyContributionCents <= 0)) {
      setError('Informe um aporte mensal válido ou deixe vazio.');
      return;
    }

    try {
      await createSavingsBox({
        name: name.trim(),
        targetAmountCents,
        initialAmountCents,
        targetMonth: targetMonth.trim() || null,
        monthlyContributionCents,
        createRecurringExpense: Boolean(monthlyContributionCents && createRecurring),
        color,
        notes: notes.trim() || null,
      });
      setCreateOpen(false);
      setName('');
      setTargetInput('');
      setInitialInput('');
      setMonthlyInput('');
      setCreateRecurring(false);
      setTargetMonth('');
      setNotes('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar caixinha.');
    }
  }

  async function handleCreateEmergency(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const monthlyBaseCents = parseBrlInputToCents(emMonthlyIncome);
    const monthsCount = Math.max(1, Math.round(Number(emMonths) || 0));
    if (!monthlyBaseCents || monthlyBaseCents <= 0) {
      setError('Informe o valor da renda ou gasto mensal.');
      return;
    }

    const targetAmountCents = monthlyBaseCents * monthsCount;
    const initialAmountCents = emInitial.trim() ? parseBrlInputToCents(emInitial) : 0;
    if (initialAmountCents === null || initialAmountCents < 0) {
      setError('Informe um saldo inicial válido ou deixe vazio.');
      return;
    }

    const monthlyContributionCents = emContribution.trim()
      ? parseBrlInputToCents(emContribution)
      : null;
    if (emContribution.trim() && (!monthlyContributionCents || monthlyContributionCents <= 0)) {
      setError('Informe um aporte mensal válido ou deixe vazio.');
      return;
    }

    try {
      await createSavingsBox({
        name: `Reserva de Emergência (${monthsCount} meses)`,
        targetAmountCents,
        initialAmountCents,
        monthlyContributionCents,
        createRecurringExpense: false,
        color: '#15803d',
        notes: `Meta baseada em ${monthsCount}x R$ ${(monthlyBaseCents / 100).toFixed(2).replace('.', ',')} por mês`,
      });
      setEmergencyOpen(false);
      setEmInitial('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar reserva de emergência.');
    }
  }

  async function handleRecordMovement(event: FormEvent) {
    event.preventDefault();
    if (!movementTarget) return;
    setError(null);

    const amountCents = parseBrlInputToCents(movAmountInput);
    if (!amountCents || amountCents <= 0) {
      setError('Informe um valor válido maior que zero.');
      return;
    }

    const resolvedNotes =
      movNotes.trim() ||
      (movementTarget.type === 'deposit' && depositMode === 'extra' ? 'Aporte extra' : null);

    try {
      await recordSavingsMovement(movementTarget.box.id, {
        type: movementTarget.type,
        amountCents,
        movementDate: movDate,
        notes: resolvedNotes,
        createTransaction: movCreateTransaction,
      });
      setMovementTarget(null);
      setMovAmountInput('');
      setMovNotes('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar movimentação.');
    }
  }

  async function openHistory(box: SavingsBox) {
    setError(null);
    try {
      const movements = await fetchSavingsMovements(box.id);
      setHistoryTarget({ box, movements });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar histórico.');
    }
  }

  const overallPercent =
    totalTargetCents > 0 ? Math.min(100, Math.round((totalSavedCents / totalTargetCents) * 100)) : 0;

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

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--m-primary)]">
            Reservas &amp; Objetivos
          </p>
          <h1 className="font-brand mt-0.5 text-2xl font-bold tracking-tight">
            Caixinhas de Metas
          </h1>
          <p className="mt-0.5 text-sm text-[var(--m-text-secondary)]">
            Acompanhe o quanto já guardou e quanto falta para cada objetivo.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEmergencyOpen(true)}
            className="m-btn-secondary"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Reserva de emergência
          </button>
          <button type="button" onClick={() => setCreateOpen(true)} className="m-btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova caixinha
          </button>
        </div>
      </header>

      <section className="m-balance-card grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
        <div>
          <span className="text-xs text-[var(--m-text-secondary)]">Total guardado</span>
          <p className="font-brand mt-1 text-2xl font-bold text-[var(--app-income)]">
            <MoneyValue cents={totalSavedCents} hidden={isPrivate} />
          </p>
        </div>
        <div>
          <span className="text-xs text-[var(--m-text-secondary)]">Soma das metas</span>
          <p className="font-brand mt-1 text-2xl font-bold">
            <MoneyValue cents={totalTargetCents} hidden={isPrivate} />
          </p>
        </div>
        <div className="flex flex-col justify-center">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-[var(--m-text-secondary)]">Progresso geral</span>
            <span className="tabular-nums font-semibold text-[var(--m-primary)]">
              {overallPercent}%
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--m-surface-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${overallPercent}%`,
                backgroundColor: 'var(--m-primary)',
              }}
            />
          </div>
        </div>
      </section>

      {boxes.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="Nenhuma caixinha criada"
          description="Crie uma caixinha para sua Reserva de Emergência, viagem ou qualquer objetivo financeiro."
          action={
            <button type="button" onClick={() => setCreateOpen(true)} className="m-btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Criar primeira caixinha
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {boxes.map((box) => (
            <div key={box.id} className="m-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: box.color }}
                    >
                      <PiggyBank className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-brand text-base font-semibold">{box.name}</h3>
                      <p className="text-xs text-[var(--m-text-secondary)]">
                        {box.targetMonth ? `Prazo: ${box.targetMonth}` : 'Sem prazo definido'}
                        {box.monthlySuggestedCents !== null && (
                          <>
                            {' '}
                            · Sugestão: ~
                            <MoneyValue cents={box.monthlySuggestedCents} hidden={isPrivate} />
                            /mês
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void openHistory(box)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
                      aria-label="Ver histórico da caixinha"
                      title="Histórico"
                    >
                      <History className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteSavingsBox(box.id).then(onRefresh)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                      aria-label="Excluir caixinha"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-brand text-xl font-bold text-[var(--app-income)]">
                    <MoneyValue cents={box.currentAmountCents} hidden={isPrivate} />
                  </span>
                  <span className="text-xs text-[var(--m-text-secondary)]">
                    Meta: <MoneyValue cents={box.targetAmountCents} hidden={isPrivate} /> (
                    {box.progressPercent}%)
                  </span>
                </div>

                <div
                  className="mt-2 h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--m-surface-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${box.progressPercent}%`,
                      backgroundColor: box.color,
                    }}
                  />
                </div>

                <p className="mt-2 text-xs text-[var(--m-text-secondary)]">
                  {box.remainingCents === 0 ? (
                    <span className="font-semibold text-[var(--app-income)]">Meta atingida!</span>
                  ) : (
                    <>
                      Falta <MoneyValue cents={box.remainingCents} hidden={isPrivate} />
                    </>
                  )}
                </p>
              </div>

              <div
                className="mt-4 flex flex-wrap gap-2 border-t pt-4"
                style={{ borderColor: 'var(--m-border)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setDepositMode('planned');
                    setMovAmountInput(
                      box.monthlySuggestedCents && box.remainingCents > 0
                        ? (Math.min(box.monthlySuggestedCents, box.remainingCents) / 100)
                            .toFixed(2)
                            .replace('.', ',')
                        : '',
                    );
                    setMovDate(todayDateKey());
                    setMovNotes('');
                    setMovCreateTransaction(true);
                    setMovementTarget({ box, type: 'deposit' });
                  }}
                  className="m-btn-primary flex-1"
                >
                  <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDepositMode('extra');
                    setMovAmountInput('');
                    setMovDate(todayDateKey());
                    setMovNotes('');
                    setMovCreateTransaction(true);
                    setMovementTarget({ box, type: 'deposit' });
                  }}
                  className="m-btn-secondary flex-1"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Extra
                </button>
                <button
                  type="button"
                  disabled={box.currentAmountCents <= 0}
                  onClick={() => {
                    setDepositMode('extra');
                    setMovAmountInput('');
                    setMovDate(todayDateKey());
                    setMovNotes('');
                    setMovCreateTransaction(true);
                    setMovementTarget({ box, type: 'withdraw' });
                  }}
                  className="m-btn-secondary flex-1 disabled:opacity-50"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  Resgatar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nova caixinha de meta">
        <form onSubmit={(e) => void handleCreateBox(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Nome da caixinha
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Reserva de Emergência, Viagem..."
              className="m-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Meta (R$)
              </label>
              <input
                type="text"
                required
                inputMode="decimal"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                placeholder="10000,00"
                className="m-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Já guardado (opcional)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={initialInput}
                onChange={(e) => setInitialInput(e.target.value)}
                placeholder="0,00"
                className="m-input tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Aporte mensal (R$, opcional)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
                placeholder="500,00"
                className="m-input tabular-nums"
              />
            </div>
            <MonthPickerField
              label="Mês alvo (opcional)"
              value={targetMonth}
              onChange={setTargetMonth}
              placeholder="Automático"
              clearable
            />
          </div>

          {(() => {
            const targetCents = parseBrlInputToCents(targetInput) ?? 0;
            const initCents = parseBrlInputToCents(initialInput) ?? 0;
            const monthlyCents = parseBrlInputToCents(monthlyInput) ?? 0;
            const remaining = Math.max(0, targetCents - initCents);
            if (remaining > 0 && monthlyCents > 0) {
              const months = Math.ceil(remaining / monthlyCents);
              const finishMonth = addMonthsClient(todayDateKey().slice(0, 7), Math.max(0, months - 1));
              return (
                <div
                  className="space-y-2 rounded-xl p-3 text-xs"
                  style={{ backgroundColor: 'var(--m-primary-container)' }}
                >
                  <p className="font-semibold text-[var(--m-primary)]">
                    Guardando <MoneyValue cents={monthlyCents} hidden={isPrivate} />/mês, você
                    atinge a meta em {months} {months === 1 ? 'mês' : 'meses'} (previsão:{' '}
                    {finishMonth}).
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 text-[var(--m-text-primary)]">
                    <input
                      type="checkbox"
                      checked={createRecurring}
                      onChange={(e) => setCreateRecurring(e.target.checked)}
                      className="h-4 w-4 accent-[var(--m-primary)]"
                    />
                    Lançar esse aporte como despesa recorrente mensal
                  </label>
                  <p className="text-[11px] text-[var(--m-text-secondary)]">
                    Além do fixo, dá para guardar qualquer outro valor (mais ou menos) pelo botão{' '}
                    <strong>+ Extra</strong>.
                  </p>
                </div>
              );
            }
            return null;
          })()}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Cor
            </label>
            <div className="flex h-11 flex-wrap items-center gap-1.5">
              {BOX_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-6 w-6 rounded-full border-2 ${
                    color === c ? 'border-[var(--m-text-primary)] scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Cor ${c}`}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Observações (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Onde está aplicado, objetivo..."
              className="m-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="m-btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="m-btn-primary">
              Criar caixinha
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={movementTarget !== null}
        onClose={() => setMovementTarget(null)}
        title={
          movementTarget?.type === 'deposit'
            ? depositMode === 'extra'
              ? `Aporte extra em ${movementTarget.box.name}`
              : `Guardar em ${movementTarget.box.name}`
            : `Resgatar de ${movementTarget?.box.name ?? ''}`
        }
      >
        <form onSubmit={(e) => void handleRecordMovement(e)} className="space-y-4">
          {movementTarget?.type === 'deposit' && (
            <div
              className="grid grid-cols-2 gap-1.5 rounded-[12px] p-1"
              style={{ backgroundColor: 'var(--m-surface-card-hover)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setDepositMode('planned');
                  if (movementTarget.box.monthlySuggestedCents && movementTarget.box.remainingCents > 0) {
                    setMovAmountInput(
                      (
                        Math.min(
                          movementTarget.box.monthlySuggestedCents,
                          movementTarget.box.remainingCents,
                        ) / 100
                      )
                        .toFixed(2)
                        .replace('.', ','),
                    );
                  }
                }}
                className="min-h-[34px] rounded-[10px] text-xs font-semibold transition-colors"
                style={{
                  backgroundColor:
                    depositMode === 'planned' ? 'var(--m-surface-card)' : 'transparent',
                  color:
                    depositMode === 'planned'
                      ? 'var(--m-text-primary)'
                      : 'var(--m-text-secondary)',
                }}
              >
                Aporte planejado
              </button>
              <button
                type="button"
                onClick={() => {
                  setDepositMode('extra');
                  setMovAmountInput('');
                }}
                className="min-h-[34px] rounded-[10px] text-xs font-semibold transition-colors"
                style={{
                  backgroundColor:
                    depositMode === 'extra' ? 'var(--m-surface-card)' : 'transparent',
                  color:
                    depositMode === 'extra'
                      ? 'var(--m-text-primary)'
                      : 'var(--m-text-secondary)',
                }}
              >
                Valor livre / extra
              </button>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              {movementTarget?.type === 'deposit' && depositMode === 'extra'
                ? 'Quanto sobrou para guardar agora? (R$)'
                : 'Valor (R$)'}
            </label>
            <input
              type="text"
              required
              inputMode="decimal"
              value={movAmountInput}
              onChange={(e) => setMovAmountInput(e.target.value)}
              placeholder={depositMode === 'extra' ? 'Ex: 75,00 ou 800,00' : '250,00'}
              className="m-input tabular-nums"
            />
          </div>

          {movementTarget?.type === 'deposit' && depositMode === 'extra' && (
            <div className="flex flex-wrap gap-1.5">
              {EXTRA_QUICK_AMOUNTS_CENTS.map((cents) => (
                <button
                  key={cents}
                  type="button"
                  onClick={() => {
                    const current = parseBrlInputToCents(movAmountInput) ?? 0;
                    const next = Math.max(0, current) + cents;
                    setMovAmountInput((next / 100).toFixed(2).replace('.', ','));
                  }}
                  className="rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors hover:border-[var(--m-primary)] hover:text-[var(--m-primary)]"
                  style={{
                    borderColor: 'var(--m-border)',
                    backgroundColor: 'var(--m-surface-card)',
                  }}
                >
                  +R$ {cents / 100}
                </button>
              ))}
              {movementTarget.box.remainingCents > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setMovAmountInput(
                      (movementTarget.box.remainingCents / 100).toFixed(2).replace('.', ','),
                    )
                  }
                  className="rounded-full px-2.5 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--m-primary-container)',
                    color: 'var(--m-primary)',
                  }}
                >
                  Completar meta
                </button>
              )}
            </div>
          )}

          {movementTarget &&
            movementTarget.type === 'deposit' &&
            (() => {
              const typedCents = parseBrlInputToCents(movAmountInput) ?? 0;
              if (typedCents <= 0) return null;
              const nextTotal = movementTarget.box.currentAmountCents + typedCents;
              const nextRemaining = Math.max(0, movementTarget.box.targetAmountCents - nextTotal);
              const nextPct =
                movementTarget.box.targetAmountCents > 0
                  ? Math.min(
                      100,
                      Math.round((nextTotal / movementTarget.box.targetAmountCents) * 100),
                    )
                  : 0;
              return (
                <div
                  className="space-y-1 rounded-xl px-3.5 py-2.5 text-xs"
                  style={{ backgroundColor: 'var(--m-primary-container)' }}
                >
                  <div className="flex justify-between font-semibold text-[var(--m-primary)]">
                    <span>
                      Novo saldo: <MoneyValue cents={nextTotal} hidden={isPrivate} />
                    </span>
                    <span>
                      {movementTarget.box.progressPercent}% → {nextPct}%
                    </span>
                  </div>
                  <p className="text-[var(--m-text-secondary)]">
                    {nextRemaining === 0 ? (
                      <strong className="text-[var(--app-income)]">Meta atingida!</strong>
                    ) : (
                      <>
                        Faltará <MoneyValue cents={nextRemaining} hidden={isPrivate} />
                      </>
                    )}
                    {depositMode === 'extra'
                      ? ' · Seu aporte mensal fixo não é alterado.'
                      : ''}
                  </p>
                </div>
              );
            })()}

          <DatePickerField label="Data" value={movDate} onChange={setMovDate} />

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Nota (opcional)
            </label>
            <input
              type="text"
              value={movNotes}
              onChange={(e) => setMovNotes(e.target.value)}
              placeholder={
                depositMode === 'extra'
                  ? 'Ex: Sobra do mês, freela, 13º...'
                  : 'Aporte do mês...'
              }
              className="m-input"
            />
          </div>

          <label
            className="flex cursor-pointer items-center gap-2 rounded-xl p-3 text-xs font-medium"
            style={{ backgroundColor: 'var(--m-surface-subtle)' }}
          >
            <input
              type="checkbox"
              checked={movCreateTransaction}
              onChange={(e) => setMovCreateTransaction(e.target.checked)}
              className="h-4 w-4 accent-[var(--m-primary)]"
            />
            {movementTarget?.type === 'deposit'
              ? 'Debitar no extrato do mês (cria despesa paga)'
              : 'Creditar no extrato do mês (cria entrada recebida)'}
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMovementTarget(null)}
              className="m-btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" className="m-btn-primary">
              {movementTarget?.type === 'deposit'
                ? depositMode === 'extra'
                  ? 'Confirmar aporte extra'
                  : 'Confirmar depósito'
                : 'Confirmar resgate'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        title="Modelo: Reserva de Emergência"
      >
        <form onSubmit={(e) => void handleCreateEmergency(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Renda / gasto mensal (R$)
              </label>
              <input
                type="text"
                required
                inputMode="decimal"
                value={emMonthlyIncome}
                onChange={(e) => setEmMonthlyIncome(e.target.value)}
                placeholder="3000,00"
                className="m-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Meses de cobertura
              </label>
              <input
                type="number"
                min={1}
                max={36}
                required
                value={emMonths}
                onChange={(e) => setEmMonths(e.target.value)}
                className="m-input tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[3, 6, 12].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setEmMonths(String(m))}
                className={Number(emMonths) === m ? 'm-btn-primary text-xs' : 'm-btn-secondary text-xs'}
              >
                {m} meses
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Aporte mensal (R$, opcional)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={emContribution}
                onChange={(e) => setEmContribution(e.target.value)}
                placeholder="500,00"
                className="m-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Já guardado (opcional)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={emInitial}
                onChange={(e) => setEmInitial(e.target.value)}
                placeholder="0,00"
                className="m-input tabular-nums"
              />
            </div>
          </div>

          {(() => {
            const baseCents = parseBrlInputToCents(emMonthlyIncome) ?? 0;
            const monthsCount = Math.max(1, Math.round(Number(emMonths) || 0));
            const targetCents = baseCents * monthsCount;
            const initCents = parseBrlInputToCents(emInitial) ?? 0;
            const contribCents = parseBrlInputToCents(emContribution) ?? 0;
            const remaining = Math.max(0, targetCents - initCents);
            const monthsToGoal =
              remaining > 0 && contribCents > 0 ? Math.ceil(remaining / contribCents) : null;
            const finishMonth = monthsToGoal
              ? addMonthsClient(todayDateKey().slice(0, 7), Math.max(0, monthsToGoal - 1))
              : null;

            return (
              <div
                className="space-y-2 rounded-xl p-3.5 text-xs"
                style={{ backgroundColor: 'var(--m-primary-container)' }}
              >
                <p className="font-brand text-sm font-bold text-[var(--m-primary)]">
                  Meta total: <MoneyValue cents={targetCents} hidden={isPrivate} />
                </p>
                {monthsToGoal && finishMonth ? (
                  <p className="text-[var(--m-text-primary)]">
                    Guardando <MoneyValue cents={contribCents} hidden={isPrivate} />/mês, você
                    completa sua reserva em{' '}
                    <strong>
                      {monthsToGoal} {monthsToGoal === 1 ? 'mês' : 'meses'}
                    </strong>{' '}
                    (previsão: {finishMonth}).
                  </p>
                ) : (
                  <p className="text-[var(--m-text-secondary)]">
                    Informe o aporte mensal para calcular em quanto tempo você completa a reserva.
                  </p>
                )}
                <p className="pt-1 text-[11px] text-[var(--m-text-secondary)]">
                  Só debita no extrato quando você clicar em <strong>Guardar</strong> ou{' '}
                  <strong>+ Extra</strong> e confirmar um depósito real.
                </p>
              </div>
            );
          })()}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEmergencyOpen(false)} className="m-btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="m-btn-primary">
              Criar reserva
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={historyTarget !== null}
        onClose={() => setHistoryTarget(null)}
        title={`Histórico — ${historyTarget?.box.name ?? ''}`}
      >
        {historyTarget && historyTarget.movements.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--m-text-secondary)]">
            Nenhuma movimentação registrada ainda.
          </p>
        ) : (
          <ul className="divide-y text-sm" style={{ borderColor: 'var(--m-border)' }}>
            {historyTarget?.movements.map((mov) => (
              <li
                key={mov.id}
                className="flex items-center justify-between py-2.5"
                style={{ borderColor: 'var(--m-border)' }}
              >
                <div>
                  <p className="font-medium">
                    {mov.type === 'deposit' ? 'Aporte' : 'Resgate'}
                  </p>
                  <p className="text-xs text-[var(--m-text-secondary)]">
                    {formatDateBr(mov.movementDate)}
                    {mov.notes ? ` · ${mov.notes}` : ''}
                  </p>
                </div>
                <span
                  className={
                    mov.type === 'deposit'
                      ? 'font-semibold text-[var(--app-income)]'
                      : 'font-semibold text-[var(--app-expense)]'
                  }
                >
                  <MoneyValue
                    cents={mov.type === 'deposit' ? mov.amountCents : -mov.amountCents}
                    signed
                    hidden={isPrivate}
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
