import { Check, Eye, EyeOff, Plus, ShoppingBag, ShoppingCart, Trash2 } from 'lucide-react';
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
import { MoneyValue } from '../../components/MoneyValue';
import { parseBrlInputToCents } from '../../lib/format';

interface PlansTabProps {
  month: string;
  isPrivate: boolean;
  categories: Category[];
  cards: CreditCard[];
  onRefreshGlobal: () => Promise<void>;
}

const PRIORITY_STYLES: Record<PlanPriority, { label: string; color: string; bg: string }> = {
  high: {
    label: 'Alta',
    color: 'var(--app-expense)',
    bg: 'var(--m-surface-card-hover)',
  },
  medium: {
    label: 'Média',
    color: 'var(--app-pending)',
    bg: 'var(--m-surface-card-hover)',
  },
  low: {
    label: 'Baixa',
    color: 'var(--m-text-secondary)',
    bg: 'var(--m-surface-card-hover)',
  },
};

export function PlansTab({
  month,
  isPrivate,
  categories,
  cards,
  onRefreshGlobal,
}: PlansTabProps) {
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
      await Promise.all([loadPlans(), onRefreshGlobal()]);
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
            Planejamento
          </p>
          <h1 className="font-brand mt-0.5 text-2xl font-bold tracking-tight">
            Planos de Futuras Compras
          </h1>
          <p className="mt-0.5 text-sm text-[var(--m-text-secondary)]">
            Em simulação na projeção:{' '}
            <strong className="text-[var(--m-text-primary)]">
              <MoneyValue cents={simulatedTotal} hidden={isPrivate} />
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setPlannedStartMonth(month);
            setModalOpen(true);
          }}
          className="m-btn-primary"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo plano de compra
        </button>
      </header>

      {activePlans.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Nenhum plano de compra ativo"
          description="Adicione desejos e compras planejadas para simular o impacto nos próximos meses antes de efetivar."
          action={
            <button
              type="button"
              onClick={() => {
                setPlannedStartMonth(month);
                setModalOpen(true);
              }}
              className="m-btn-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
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
              <div key={plan.id} className="m-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-brand text-base font-semibold">{plan.name}</h3>
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          style={{ backgroundColor: badge.bg, color: badge.color }}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--m-text-secondary)]">
                        Início previsto: {plan.plannedStartMonth}
                        {card ? ` · ${card.name}` : ''}
                        {cat ? ` · ${cat.name}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void deletePurchasePlan(plan.id).then(() =>
                          Promise.all([loadPlans(), onRefreshGlobal()]),
                        )
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                      aria-label="Excluir plano"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="font-brand text-xl font-bold">
                      <MoneyValue cents={plan.estimatedAmountCents} hidden={isPrivate} />
                    </span>
                    <span className="text-xs text-[var(--m-text-secondary)]">
                      {plan.installmentCount}x de ~
                      <MoneyValue cents={perInstallment} hidden={isPrivate} />
                    </span>
                  </div>
                  {plan.notes && (
                    <p className="mt-2 text-xs text-[var(--m-text-secondary)]">{plan.notes}</p>
                  )}
                </div>

                <div
                  className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-4"
                  style={{ borderColor: 'var(--m-border)' }}
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleSimulated(plan)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: plan.isSimulated
                        ? 'var(--m-primary-container)'
                        : 'var(--m-surface-card-hover)',
                      color: plan.isSimulated ? 'var(--m-primary)' : 'var(--m-text-secondary)',
                    }}
                  >
                    {plan.isSimulated ? (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Simulando
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Fora da simulação
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleConvert(plan)}
                    className="m-btn-primary"
                  >
                    <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    Efetivar compra
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {historyPlans.length > 0 && (
        <section className="m-card p-5 sm:p-6">
          <h3 className="font-brand text-base font-semibold">Planos Efetivados</h3>
          <ul className="mt-3 divide-y" style={{ borderColor: 'var(--m-border)' }}>
            {historyPlans.map((plan) => (
              <li
                key={plan.id}
                className="flex items-center justify-between py-2.5 text-sm"
                style={{ borderColor: 'var(--m-border)' }}
              >
                <span className="flex items-center gap-2 text-[var(--m-text-secondary)]">
                  <Check className="h-4 w-4 text-[var(--app-income)]" aria-hidden="true" />
                  {plan.name} ({plan.installmentCount}x)
                </span>
                <span className="font-semibold">
                  <MoneyValue cents={plan.estimatedAmountCents} hidden={isPrivate} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo plano de compra futura"
      >
        <form onSubmit={(e) => void handleCreatePlan(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              O que você planeja comprar?
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Notebook, Cadeira ergonômica, Viagem..."
              className="m-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Valor estimado (R$)
              </label>
              <input
                type="text"
                required
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="3500,00"
                className="m-input tabular-nums"
              />
            </div>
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
                className="m-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Mês pretendido
              </label>
              <input
                type="month"
                required
                value={plannedStartMonth}
                onChange={(e) => setPlannedStartMonth(e.target.value)}
                className="m-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Prioridade
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PlanPriority)}
                className="m-input"
              >
                <option value="high">Alta</option>
                <option value="medium">Média</option>
                <option value="low">Baixa</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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

          <label className="flex items-center gap-2 text-xs text-[var(--m-text-secondary)]">
            <input
              type="checkbox"
              checked={isSimulated}
              onChange={(e) => setIsSimulated(e.target.checked)}
              className="h-4 w-4 accent-[var(--m-primary)]"
            />
            Incluir imediatamente na simulação da projeção 6–12 meses
          </label>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Notas (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Link, modelo, condição..."
              className="m-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="m-btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="m-btn-primary">
              Salvar plano
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
