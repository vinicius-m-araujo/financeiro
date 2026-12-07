import { Pause, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { fetchProjection, type MonthlyProjectionPoint } from '../../api/projection';
import {
  createRecurrence,
  deleteRecurrence,
  fetchRecurrences,
  materializeRecurrences,
  updateRecurrence,
  type RecurringRule,
} from '../../api/recurrences';
import type { Category, CreditCard, RecurrenceFrequency, TransactionType } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import {
  formatCents,
  formatShortMonthLabel,
  parseBrlInputToCents,
} from '../../lib/format';

interface ProjectionTabProps {
  month: string;
  categories: Category[];
  cards: CreditCard[];
  onRefreshGlobal: () => Promise<void>;
}

export function ProjectionTab({
  month,
  categories,
  cards,
  onRefreshGlobal,
}: ProjectionTabProps) {
  const [horizon, setHorizon] = useState<6 | 12>(6);
  const [points, setPoints] = useState<MonthlyProjectionPoint[]>([]);
  const [rules, setRules] = useState<RecurringRule[]>([]);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form recorrência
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

  const maxBarValue = Math.max(
    1,
    ...points.flatMap((p) => [p.totalIncomeCents, p.totalExpenseCents]),
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Projeção Futura &amp; Recorrências</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Combina lançamentos, parcelas, contas fixas recorrentes e planos simulados.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          {([6, 12] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setHorizon(n)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                horizon === n
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {n} meses
            </button>
          ))}
        </div>
      </div>

      {/* Gráfico comparativo leve em HTML + Tailwind CSS (sem SVG pesado) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Comparativo Entradas × Saídas Projetadas</h3>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> Entradas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" /> Saídas reais/recorr.
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-400" /> Planos simulados
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {points.map((point) => {
            const incomePct = Math.round((point.totalIncomeCents / maxBarValue) * 100);
            const baseAndRecurrentExpense =
              point.baseExpenseCents + point.installmentsExpenseCents + point.recurringExpenseCents;
            const realExpPct = Math.round((baseAndRecurrentExpense / maxBarValue) * 100);
            const simPct = Math.round((point.simulatedPlansExpenseCents / maxBarValue) * 100);

            return (
              <div key={point.month} className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="w-20 font-medium capitalize">
                    {formatShortMonthLabel(point.month)}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      +{formatCents(point.totalIncomeCents)}
                    </span>
                    <span className="text-rose-600 dark:text-rose-400">
                      -{formatCents(point.totalExpenseCents)}
                    </span>
                    <span
                      className={`font-semibold ${
                        point.balanceWithPlansCents < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      Saldo: {formatCents(point.balanceWithPlansCents)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${incomePct}%` }}
                    />
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full bg-rose-500 transition-all"
                      style={{ width: `${realExpPct}%` }}
                    />
                    {simPct > 0 && (
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${simPct}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Mês</th>
              <th className="px-4 py-3 font-medium">Entradas</th>
              <th className="px-4 py-3 font-medium">Despesas + Recorr.</th>
              <th className="px-4 py-3 font-medium">Parcelas</th>
              <th className="px-4 py-3 font-medium">Planos Simulados</th>
              <th className="px-4 py-3 font-medium">Saldo s/ Planos</th>
              <th className="px-4 py-3 font-medium">Saldo c/ Planos</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {points.map((point) => (
              <tr key={point.month}>
                <td className="px-4 py-2.5 font-medium capitalize">
                  {formatShortMonthLabel(point.month)}
                </td>
                <td className="px-4 py-2.5 text-emerald-600 dark:text-emerald-400">
                  {formatCents(point.totalIncomeCents)}
                </td>
                <td className="px-4 py-2.5">
                  {formatCents(point.baseExpenseCents + point.recurringExpenseCents)}
                </td>
                <td className="px-4 py-2.5">{formatCents(point.installmentsExpenseCents)}</td>
                <td className="px-4 py-2.5 text-amber-600 dark:text-amber-400">
                  {formatCents(point.simulatedPlansExpenseCents)}
                </td>
                <td className="px-4 py-2.5 font-medium">
                  {formatCents(point.balanceWithoutPlansCents)}
                </td>
                <td
                  className={`px-4 py-2.5 font-semibold ${
                    point.balanceWithPlansCents < 0 ? 'text-rose-600 dark:text-rose-400' : ''
                  }`}
                >
                  {formatCents(point.balanceWithPlansCents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">Entradas &amp; Contas Fixas Recorrentes</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Salário, aluguel, assinaturas e contas anuais que alimentam a projeção.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleMaterialize()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Gerar lançamentos de {month}
            </button>
            <button
              type="button"
              onClick={() => {
                setStartMonth(month);
                setRuleModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova recorrência
            </button>
          </div>
        </div>

        <div className="mt-4">
          {rules.length === 0 ? (
            <EmptyState
              title="Nenhuma recorrência cadastrada"
              description="Cadastre seu salário ou despesas fixas para projetar os próximos meses."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className={`flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm ${
                    rule.isActive ? '' : 'opacity-55'
                  }`}
                >
                  <div>
                    <p className="font-medium">{rule.description}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {rule.frequency === 'monthly' ? 'Mensal' : 'Anual'} • Dia {rule.dayOfMonth} •
                      Início: {rule.startMonth}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        rule.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {rule.type === 'income' ? '+' : '-'}
                      {formatCents(rule.amountCents)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void updateRecurrence(rule.id, { isActive: !rule.isActive }).then(loadData)
                      }
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title={rule.isActive ? 'Pausar' : 'Ativar'}
                    >
                      {rule.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteRecurrence(rule.id).then(loadData)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      aria-label="Excluir recorrência"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <Modal
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        title="Nova regra recorrente"
      >
        <form onSubmit={(e) => void handleCreateRule(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`rounded-lg py-1.5 text-sm font-medium ${
                type === 'expense' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Despesa fixa
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`rounded-lg py-1.5 text-sm font-medium ${
                type === 'income'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Receita fixa
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Descrição</label>
            <input
              type="text"
              required
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Ex: Salário, Aluguel, Internet..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Valor (R$)</label>
              <input
                type="text"
                required
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="1500,00"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Frequência</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="monthly">Mensal</option>
                <option value="yearly">Anual</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Dia do mês</label>
              <input
                type="number"
                min={1}
                max={31}
                required
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Mês inicial</label>
              <input
                type="month"
                required
                value={startMonth}
                onChange={(e) => setStartMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Categoria</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">Sem categoria</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            {type === 'expense' && (
              <div>
                <label className="mb-1 block text-xs font-medium">Cartão (opcional)</label>
                <select
                  value={creditCardId}
                  onChange={(e) => setCreditCardId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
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

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRuleModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Salvar recorrência
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
