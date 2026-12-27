import { CalendarRange, Pause, Play, Plus, RefreshCw, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { fetchProjection, type MonthlyProjectionPoint } from '../../api/projection';
import {
  createRecurrence,
  deleteRecurrence,
  fetchRecurrences,
  materializeRecurrences,
  updateRecurrence,
  type RecurringRule,
} from '../../api/recurrences';
import type {
  Category,
  CategoryType,
  CreditCard,
  RecurrenceFrequency,
  TransactionType,
} from '../../api/types';
import { CategorySelectWithCreate } from '../../components/CategorySelectWithCreate';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { MoneyValue } from '../../components/MoneyValue';
import { MonthPickerField } from '../../components/MonthPickerField';
import { formatShortMonthLabel, parseBrlInputToCents } from '../../lib/format';
import {
  applyProjectionSimulation,
  type IncomeSimulationMode,
} from '../../lib/projection-simulator';

interface ProjectionTabProps {
  month: string;
  isPrivate: boolean;
  categories: Category[];
  cards: CreditCard[];
  onRefreshGlobal: () => Promise<void>;
  onCreateCategory: (payload: {
    name: string;
    type: CategoryType;
    color: string;
  }) => Promise<Category>;
}

export function ProjectionTab({
  month,
  isPrivate,
  categories,
  cards,
  onRefreshGlobal,
  onCreateCategory,
}: ProjectionTabProps) {
  const [horizon, setHorizon] = useState<6 | 12>(6);
  const [points, setPoints] = useState<MonthlyProjectionPoint[]>([]);
  const [rules, setRules] = useState<RecurringRule[]>([]);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [simIncomeInput, setSimIncomeInput] = useState('');
  const [simMode, setSimMode] = useState<IncomeSimulationMode>('floor');
  const [simExtraExpenseInput, setSimExtraExpenseInput] = useState('');

  const [desc, setDesc] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [dayOfMonth, setDayOfMonth] = useState('5');
  const [categoryId, setCategoryId] = useState('');
  const [creditCardId, setCreditCardId] = useState('');
  const [startMonth, setStartMonth] = useState(month);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [proj, rec] = await Promise.all([
        fetchProjection(month, horizon),
        fetchRecurrences(),
      ]);
      setPoints(proj.points);
      setRules(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar projeção.');
    }
  }, [month, horizon]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateRule(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const amountCents = parseBrlInputToCents(amountInput);
    if (!amountCents || amountCents <= 0) {
      setError('Informe um valor válido.');
      return;
    }

    try {
      await createRecurrence({
        description: desc.trim(),
        type,
        amountCents,
        frequency,
        dayOfMonth: Number(dayOfMonth),
        categoryId: categoryId ? Number(categoryId) : null,
        creditCardId: creditCardId ? Number(creditCardId) : null,
        startMonth,
      });
      setRuleModalOpen(false);
      setDesc('');
      setAmountInput('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar recorrência.');
    }
  }

  async function handleMaterialize() {
    setError(null);
    setFeedback(null);
    try {
      const result = await materializeRecurrences(month);
      setFeedback(
        result.created.length > 0
          ? `${result.created.length} lançamento(s) previsto(s) gerado(s) para ${month}.`
          : `Todas as recorrências ativas de ${month} já estavam geradas.`,
      );
      await Promise.all([loadData(), onRefreshGlobal()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar recorrências do mês.');
    }
  }

  const simulation = useMemo(() => {
    const parsedIncome = simIncomeInput.trim() ? parseBrlInputToCents(simIncomeInput) : null;
    const parsedExtra = simExtraExpenseInput.trim()
      ? (parseBrlInputToCents(simExtraExpenseInput) ?? 0)
      : 0;
    return applyProjectionSimulation(points, {
      simulatedIncomeCents: parsedIncome,
      mode: simMode,
      extraVariableExpenseCents: parsedExtra,
    });
  }, [points, simIncomeInput, simMode, simExtraExpenseInput]);

  const displayedPoints = simulation.points;
  const { summary } = simulation;

  const maxBarValue = Math.max(
    1,
    ...displayedPoints.flatMap((p) => [p.totalIncomeCents, p.totalExpenseCents]),
  );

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
      {feedback && (
        <div
          className="m-card px-4 py-3 text-sm"
          style={{
            borderColor: 'var(--m-primary)',
            backgroundColor: 'var(--m-primary-container)',
            color: 'var(--m-primary)',
          }}
        >
          {feedback}
        </div>
      )}

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--m-primary)]">
            Futuro &amp; Contas Fixas
          </p>
          <h1 className="font-brand mt-0.5 text-2xl font-bold tracking-tight">
            Projeção de {horizon} meses
          </h1>
          <p className="mt-0.5 text-sm text-[var(--m-text-secondary)]">
            Lançamentos, parcelas, recorrências e planos simulados em um único panorama.
          </p>
        </div>

        <div
          className="flex items-center gap-1 rounded-full border p-1"
          style={{
            backgroundColor: 'var(--m-surface-card)',
            borderColor: 'var(--m-border)',
          }}
        >
          {([6, 12] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setHorizon(n)}
              className="min-h-[36px] rounded-full px-4 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: horizon === n ? 'var(--m-primary)' : 'transparent',
                color: horizon === n ? 'var(--m-on-primary)' : 'var(--m-text-secondary)',
              }}
            >
              {n} meses
            </button>
          ))}
        </div>
      </header>

      {/* Simulador "E se?" em memória (não altera o banco) */}
      <section
        className="m-card p-5 sm:p-6"
        style={
          simulation.isActive
            ? {
                borderColor: 'var(--m-primary)',
                boxShadow: '0 0 0 1px var(--m-primary-container)',
              }
            : undefined
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[var(--m-primary)]" aria-hidden="true" />
            <h2 className="font-brand text-base font-semibold">Simulador &ldquo;E se?&rdquo;</h2>
            {simulation.isActive && (
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--m-primary-container)',
                  color: 'var(--m-primary)',
                }}
              >
                Simulação ativa
              </span>
            )}
          </div>
          {simulation.isActive && (
            <button
              type="button"
              onClick={() => {
                setSimIncomeInput('');
                setSimExtraExpenseInput('');
              }}
              className="m-btn-secondary !min-h-[34px] !px-3 !text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Limpar simulação
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-[var(--m-text-secondary)]">
          Teste cenários de renda e gastos variáveis em memória — nenhuma recorrência real é alterada.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="sim-income-input"
              className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]"
            >
              Renda mensal simulada (R$)
            </label>
            <input
              id="sim-income-input"
              type="text"
              inputMode="decimal"
              value={simIncomeInput}
              onChange={(e) => setSimIncomeInput(e.target.value)}
              placeholder="Ex: 6550,00"
              className="m-input tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="sim-mode-select"
              className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]"
            >
              Modo da renda
            </label>
            <select
              id="sim-mode-select"
              value={simMode}
              onChange={(e) => setSimMode(e.target.value as IncomeSimulationMode)}
              className="m-input"
            >
              <option value="floor">Piso mínimo (eleva meses menores)</option>
              <option value="fixed">Fixar em todos os meses</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="sim-extra-expense-input"
              className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]"
            >
              Gasto variável extra/mês (R$)
            </label>
            <input
              id="sim-extra-expense-input"
              type="text"
              inputMode="decimal"
              value={simExtraExpenseInput}
              onChange={(e) => setSimExtraExpenseInput(e.target.value)}
              placeholder="Ex: 1200,00"
              className="m-input tabular-nums"
            />
          </div>
        </div>

        <div className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4" style={{ borderColor: 'var(--m-border)' }}>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--m-text-secondary)]">
              Renda ({horizon}m)
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--app-income)]">
              <MoneyValue cents={summary.totalIncomeCents} hidden={isPrivate} />
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--m-text-secondary)]">
              Despesa ({horizon}m)
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--app-expense)]">
              <MoneyValue cents={summary.totalExpenseCents} hidden={isPrivate} />
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--m-text-secondary)]">
              Sobra projetada ({horizon}m)
            </p>
            <p
              className={`mt-0.5 text-sm font-semibold ${
                summary.totalBalanceWithPlansCents < 0 ? 'text-[var(--app-expense)]' : ''
              }`}
            >
              <MoneyValue cents={summary.totalBalanceWithPlansCents} signed hidden={isPrivate} />
            </p>
            <p className="text-[11px] text-[var(--m-text-secondary)]">
              Média: <MoneyValue cents={summary.averageMonthlyBalanceCents} signed hidden={isPrivate} />/mês
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--m-text-secondary)]">
              Diferença vs. atual
            </p>
            <p
              className={`mt-0.5 text-sm font-semibold ${
                summary.deltaBalanceWithPlansCents > 0
                  ? 'text-[var(--app-income)]'
                  : summary.deltaBalanceWithPlansCents < 0
                    ? 'text-[var(--app-expense)]'
                    : 'text-[var(--m-text-secondary)]'
              }`}
            >
              <MoneyValue cents={summary.deltaBalanceWithPlansCents} signed hidden={isPrivate} />
            </p>
          </div>
        </div>
      </section>

      {/* Gráfico comparativo leve em HTML + Tailwind CSS (zero SVG pesado) */}
      <section className="m-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-brand text-base font-semibold">Entradas × Saídas por Mês</h2>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--m-text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-[3px]"
                style={{ backgroundColor: 'var(--m-primary)' }}
              />
              Entradas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-[3px]"
                style={{ backgroundColor: 'var(--app-expense)' }}
              />
              Saídas reais/recorr.
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-[3px]"
                style={{ backgroundColor: 'var(--app-pending)' }}
              />
              Planos simulados
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {displayedPoints.map((point) => {
            const incomePct = Math.round((point.totalIncomeCents / maxBarValue) * 100);
            const realExpense =
              point.baseExpenseCents + point.installmentsExpenseCents + point.recurringExpenseCents;
            const realExpPct = Math.round((realExpense / maxBarValue) * 100);
            const simPct = Math.round((point.simulatedPlansExpenseCents / maxBarValue) * 100);

            return (
              <div key={point.month} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="w-20 font-semibold capitalize">
                    {formatShortMonthLabel(point.month)}
                  </span>
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="font-medium text-[var(--app-income)]">
                      <MoneyValue
                        cents={point.totalIncomeCents}
                        signed
                        forcePositiveSign
                        hidden={isPrivate}
                      />
                    </span>
                    <span className="font-medium text-[var(--app-expense)]">
                      <MoneyValue cents={-point.totalExpenseCents} signed hidden={isPrivate} />
                    </span>
                    <span
                      className={`font-semibold ${
                        point.balanceWithPlansCents < 0
                          ? 'text-[var(--app-expense)]'
                          : 'text-[var(--m-text-primary)]'
                      }`}
                    >
                      Saldo: <MoneyValue cents={point.balanceWithPlansCents} signed hidden={isPrivate} />
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div
                    className="h-2 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--m-surface-card-hover)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${incomePct}%`,
                        backgroundColor: 'var(--m-primary)',
                      }}
                    />
                  </div>
                  <div
                    className="flex h-2 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--m-surface-card-hover)' }}
                  >
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${realExpPct}%`,
                        backgroundColor: 'var(--app-expense)',
                      }}
                    />
                    {simPct > 0 && (
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${simPct}%`,
                          backgroundColor: 'var(--app-pending)',
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="m-card overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead
            className="border-b text-[var(--m-text-secondary)]"
            style={{
              borderColor: 'var(--m-border)',
              backgroundColor: 'var(--m-surface-card-hover)',
            }}
          >
            <tr>
              <th className="px-4 py-3 font-semibold">Mês</th>
              <th className="px-4 py-3 font-semibold">Entradas</th>
              <th className="px-4 py-3 font-semibold">Despesas + Recorr.</th>
              <th className="px-4 py-3 font-semibold">Parcelas</th>
              <th className="px-4 py-3 font-semibold">Planos Simulados</th>
              <th className="px-4 py-3 font-semibold">Saldo s/ Planos</th>
              <th className="px-4 py-3 font-semibold">Saldo c/ Planos</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--m-border)' }}>
            {displayedPoints.map((point) => (
              <tr key={point.month} style={{ borderColor: 'var(--m-border)' }}>
                <td className="px-4 py-3 font-semibold capitalize">
                  {formatShortMonthLabel(point.month)}
                </td>
                <td className="px-4 py-3 font-medium text-[var(--app-income)]">
                  <MoneyValue
                    cents={point.totalIncomeCents}
                    signed
                    forcePositiveSign
                    hidden={isPrivate}
                  />
                </td>
                <td className="px-4 py-3">
                  <MoneyValue
                    cents={point.baseExpenseCents + point.recurringExpenseCents}
                    hidden={isPrivate}
                  />
                </td>
                <td className="px-4 py-3">
                  <MoneyValue cents={point.installmentsExpenseCents} hidden={isPrivate} />
                </td>
                <td className="px-4 py-3 font-medium text-[var(--app-pending)]">
                  <MoneyValue cents={point.simulatedPlansExpenseCents} hidden={isPrivate} />
                </td>
                <td className="px-4 py-3 font-medium">
                  <MoneyValue cents={point.balanceWithoutPlansCents} signed hidden={isPrivate} />
                </td>
                <td
                  className={`px-4 py-3 font-semibold ${
                    point.balanceWithPlansCents < 0 ? 'text-[var(--app-expense)]' : ''
                  }`}
                >
                  <MoneyValue cents={point.balanceWithPlansCents} signed hidden={isPrivate} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot
            className="border-t font-semibold"
            style={{
              borderColor: 'var(--m-border)',
              backgroundColor: 'var(--m-surface-card-hover)',
            }}
          >
            <tr>
              <td className="px-4 py-3">Total ({horizon}m)</td>
              <td className="px-4 py-3 text-[var(--app-income)]">
                <MoneyValue
                  cents={summary.totalIncomeCents}
                  signed
                  forcePositiveSign
                  hidden={isPrivate}
                />
              </td>
              <td className="px-4 py-3">
                <MoneyValue
                  cents={summary.totalBaseAndRecurringExpenseCents}
                  hidden={isPrivate}
                />
              </td>
              <td className="px-4 py-3">
                <MoneyValue cents={summary.totalInstallmentsExpenseCents} hidden={isPrivate} />
              </td>
              <td className="px-4 py-3 text-[var(--app-pending)]">
                <MoneyValue cents={summary.totalSimulatedPlansExpenseCents} hidden={isPrivate} />
              </td>
              <td className="px-4 py-3">
                <MoneyValue
                  cents={summary.totalBalanceWithoutPlansCents}
                  signed
                  hidden={isPrivate}
                />
              </td>
              <td
                className={`px-4 py-3 ${
                  summary.totalBalanceWithPlansCents < 0 ? 'text-[var(--app-expense)]' : ''
                }`}
              >
                <MoneyValue
                  cents={summary.totalBalanceWithPlansCents}
                  signed
                  hidden={isPrivate}
                />
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section className="m-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-brand text-base font-semibold">Entradas &amp; Contas Fixas Recorrentes</h2>
            <p className="text-xs text-[var(--m-text-secondary)]">
              Salário, aluguel e assinaturas que aparecem automaticamente ao abrir cada mês.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void handleMaterialize()} className="m-btn-secondary">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Gerar lançamentos de {month}
            </button>
            <button
              type="button"
              onClick={() => {
                setStartMonth(month);
                setRuleModalOpen(true);
              }}
              className="m-btn-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nova recorrência
            </button>
          </div>
        </div>

        <div className="mt-4">
          {rules.length === 0 ? (
            <EmptyState
              icon={CalendarRange}
              title="Nenhuma recorrência cadastrada"
              description="Cadastre seu salário ou despesas fixas mensais/anuais para projetar automaticamente."
            />
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--m-border)' }}>
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className={`flex flex-wrap items-center justify-between gap-3 py-3 text-sm ${
                    rule.isActive ? '' : 'opacity-55'
                  }`}
                  style={{ borderColor: 'var(--m-border)' }}
                >
                  <div>
                    <p className="font-medium">{rule.description}</p>
                    <p className="text-xs text-[var(--m-text-secondary)]">
                      {rule.frequency === 'monthly' ? 'Mensal' : 'Anual'} · Dia {rule.dayOfMonth} ·
                      Início: {rule.startMonth}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        rule.type === 'income'
                          ? 'text-[var(--app-income)]'
                          : 'text-[var(--app-expense)]'
                      }`}
                    >
                      <MoneyValue
                        cents={rule.type === 'income' ? rule.amountCents : -rule.amountCents}
                        signed
                        hidden={isPrivate}
                      />
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void updateRecurrence(rule.id, { isActive: !rule.isActive }).then(loadData)
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
                      title={rule.isActive ? 'Pausar' : 'Ativar'}
                      aria-label={rule.isActive ? 'Pausar recorrência' : 'Ativar recorrência'}
                    >
                      {rule.isActive ? (
                        <Pause className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteRecurrence(rule.id).then(loadData)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                      aria-label="Excluir recorrência"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <Modal
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        title="Nova regra recorrente"
      >
        <form onSubmit={(e) => void handleCreateRule(e)} className="space-y-4">
          <div
            className="grid grid-cols-2 gap-1.5 rounded-[12px] p-1"
            style={{ backgroundColor: 'var(--m-surface-card-hover)' }}
          >
            <button
              type="button"
              onClick={() => setType('expense')}
              className="min-h-[40px] rounded-[10px] text-sm font-semibold"
              style={{
                backgroundColor: type === 'expense' ? 'var(--app-expense)' : 'transparent',
                color: type === 'expense' ? '#ffffff' : 'var(--m-text-secondary)',
              }}
            >
              Despesa fixa
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className="min-h-[40px] rounded-[10px] text-sm font-semibold"
              style={{
                backgroundColor: type === 'income' ? 'var(--m-primary)' : 'transparent',
                color: type === 'income' ? 'var(--m-on-primary)' : 'var(--m-text-secondary)',
              }}
            >
              Receita fixa
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Descrição
            </label>
            <input
              type="text"
              required
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Ex: Salário, Aluguel, Internet..."
              className="m-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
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
                placeholder="1500,00"
                className="m-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Frequência
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                className="m-input"
              >
                <option value="monthly">Mensal</option>
                <option value="yearly">Anual</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Dia do mês
              </label>
              <input
                type="number"
                min={1}
                max={31}
                required
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                className="m-input"
              />
            </div>
            <MonthPickerField
              label="Mês inicial"
              value={startMonth}
              onChange={setStartMonth}
            />
          </div>

          <CategorySelectWithCreate
            categories={categories}
            value={categoryId}
            onChange={setCategoryId}
            defaultType={type}
            onCreateCategory={onCreateCategory}
          />
          {type === 'expense' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Cartão (opcional)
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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRuleModalOpen(false)}
              className="m-btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" className="m-btn-primary">
              Salvar recorrência
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
