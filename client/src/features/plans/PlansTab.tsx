import { Check, Eye, EyeOff, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  convertPurchasePlan,
  createPurchasePlan,
  deletePurchasePlan,
  fetchPurchasePlans,
  updatePurchasePlan,
  type PurchasePlan,
} from '../../api/purchase-plans';
import type { Category, CreditCard, PlanPriority } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { formatCents, parseBrlInputToCents } from '../../lib/format';

interface PlansTabProps {
  month: string;
  categories: Category[];
  cards: CreditCard[];
  onRefreshGlobal: () => Promise<void>;
}

const PRIORITY_STYLES: Record<PlanPriority, { label: string; cls: string }> = {
  high: {
    label: 'Alta',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  },
  medium: {
    label: 'Média',
    cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  },
  low: {
    label: 'Baixa',
    cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export function PlansTab({ month, categories, cards, onRefreshGlobal }: PlansTabProps) {
  const [plans, setPlans] = useState<PurchasePlan[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [installmentCount, setInstallmentCount] = useState('1');
  const [plannedStartMonth, setPlannedStartMonth] = useState(month);
  const [priority, setPriority] = useState<PlanPriority>('medium');
  const [creditCardId, setCreditCardId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [isSimulated, setIsSimulated] = useState(true);
  const [notes, setNotes] = useState('');

  const loadPlans = useCallback(async () => {
    setError(null);
    try {
      const data = await fetchPurchasePlans();
      setPlans(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar planos.');
    }
  }, []);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  async function handleCreatePlan(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const estimatedAmountCents = parseBrlInputToCents(amountInput);
    if (!estimatedAmountCents || estimatedAmountCents <= 0) {
      setError('Informe um valor estimado válido.');
      return;
    }

    try {
      await createPurchasePlan({
        name: name.trim(),
        estimatedAmountCents,
        installmentCount: Number(installmentCount),
        plannedStartMonth,
        priority,
        creditCardId: creditCardId ? Number(creditCardId) : null,
        categoryId: categoryId ? Number(categoryId) : null,
        isSimulated,
        notes: notes.trim() || null,
      });
      setModalOpen(false);
      setName('');
      setAmountInput('');
      setInstallmentCount('1');
      setNotes('');
      await Promise.all([loadPlans(), onRefreshGlobal()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar plano.');
    }
  }

  async function handleToggleSimulated(plan: PurchasePlan) {
    setError(null);
    try {
      await updatePurchasePlan(plan.id, { isSimulated: !plan.isSimulated });
      await loadPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar simulação.');
    }
  }

  async function handleConvert(plan: PurchasePlan) {
    setError(null);
    setFeedback(null);
    try {
      await convertPurchasePlan(plan.id);
      setFeedback(`Plano "${plan.name}" efetivado como lançamento real!`);
      await Promise.all([loadPlans(), onRefreshGlobal()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao efetivar compra.');
    }
  }

  const activePlans = plans.filter((p) => p.status === 'planned');
  const historyPlans = plans.filter((p) => p.status !== 'planned');
  const simulatedTotal = activePlans
    .filter((p) => p.isSimulated)
    .reduce((sum, p) => sum + p.estimatedAmountCents, 0);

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
          <h2 className="text-lg font-semibold">Planos de Futuras Compras</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total em simulação na projeção: <strong>{formatCents(simulatedTotal)}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setPlannedStartMonth(month);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Novo plano de compra
        </button>
      </div>

      {activePlans.length === 0 ? (
        <EmptyState
          title="Nenhum plano de compra ativo"
          description="Adicione itens desejados (ex: notebook, viagem) para simular o impacto nos próximos meses."
          action={
            <button
              type="button"
              onClick={() => {
                setPlannedStartMonth(month);
                setModalOpen(true);
              }}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Criar primeiro plano
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {activePlans.map((plan) => {
            const card = plan.creditCardId ? cards.find((c) => c.id === plan.creditCardId) : null;
            const cat = plan.categoryId ? categories.find((c) => c.id === plan.categoryId) : null;
            const badge = PRIORITY_STYLES[plan.priority];
            const perInstallment = Math.round(plan.estimatedAmountCents / plan.installmentCount);

            return (
              <div
                key={plan.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold">{plan.name}</h3>
                        <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Início previsto: {plan.plannedStartMonth}
                        {card ? ` • ${card.name}` : ''}
                        {cat ? ` • ${cat.name}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deletePurchasePlan(plan.id).then(loadPlans)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      aria-label="Excluir plano"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-lg font-semibold">
                      {formatCents(plan.estimatedAmountCents)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {plan.installmentCount}x de ~{formatCents(perInstallment)}
                    </span>
                  </div>
                  {plan.notes && (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{plan.notes}</p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => void handleToggleSimulated(plan)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      plan.isSimulated
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {plan.isSimulated ? (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Simulando na projeção
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Fora da simulação
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleConvert(plan)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" />
                    Efetivar compra
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {historyPlans.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold">Planos Efetivados</h3>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {historyPlans.map((plan) => (
              <div key={plan.id} className="flex items-center justify-between py-2 text-sm">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Check className="h-4 w-4 text-emerald-500" />
                  {plan.name} ({plan.installmentCount}x)
                </span>
                <span className="font-medium">{formatCents(plan.estimatedAmountCents)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo plano de compra futura"
      >
        <form onSubmit={(e) => void handleCreatePlan(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">O que você planeja comprar?</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Notebook, Cadeira ergonômica, Viagem..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Valor estimado (R$)</label>
              <input
                type="text"
                required
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="3500,00"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Parcelas</label>
              <input
                type="number"
                min={1}
                max={120}
                required
                value={installmentCount}
                onChange={(e) => setInstallmentCount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Mês pretendido</label>
              <input
                type="month"
                required
                value={plannedStartMonth}
                onChange={(e) => setPlannedStartMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Prioridade</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PlanPriority)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="high">Alta</option>
                <option value="medium">Média</option>
                <option value="low">Baixa</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
            <div>
              <label className="mb-1 block text-xs font-medium">Categoria</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">Sem categoria</option>
                {categories
                  .filter((c) => c.type !== 'income')
                  .map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isSimulated}
              onChange={(e) => setIsSimulated(e.target.checked)}
              className="rounded border-slate-300"
            />
            Incluir imediatamente na simulação da projeção 6–12 meses
          </label>

          <div>
            <label className="mb-1 block text-xs font-medium">Notas (opcional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Link, modelo, condição..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Salvar plano
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
