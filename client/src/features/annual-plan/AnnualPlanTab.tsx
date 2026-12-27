import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Heart,
  History,
  Pencil,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createAnnualGoal,
  deleteAnnualGoal,
  fetchAnnualGoalCheckins,
  fetchAnnualGoals,
  recordAnnualGoalCheckin,
  updateAnnualGoal,
  type AnnualGoal,
  type AnnualGoalCategory,
  type AnnualGoalCheckin,
  type AnnualGoalOwner,
  type AnnualGoalType,
  type AnnualGoalsResponse,
} from '../../api/annual-goals';
import {
  fetchAnnualPlanSettings,
  type AnnualPlanSettings,
} from '../../api/settings';
import { DatePickerField } from '../../components/DatePickerField';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { formatDateBr, todayDateKey } from '../../lib/format';

const DEFAULT_PLAN_SETTINGS: AnnualPlanSettings = {
  mode: 'couple',
  coupleLabel: 'Casal',
  person1Label: 'Pessoa 1',
  person2Label: 'Pessoa 2',
};

const OWNER_COLORS: Record<AnnualGoalOwner, string> = {
  couple: '#15803d',
  vinicius: '#0ea5e9',
  luiza: '#ec4899',
};

const CATEGORY_META: Record<AnnualGoalCategory, { label: string; color: string }> = {
  health: { label: 'Saúde', color: '#10b981' },
  finance: { label: 'Finanças', color: '#15803d' },
  travel: { label: 'Viagem', color: '#0ea5e9' },
  home: { label: 'Casa', color: '#f59e0b' },
  study: { label: 'Estudos', color: '#6366f1' },
  couple: { label: 'Casal', color: '#ec4899' },
  personal: { label: 'Pessoal', color: '#64748b' },
};

const QUICK_IDEAS: Array<{
  title: string;
  owner: AnnualGoalOwner;
  category: AnnualGoalCategory;
  goalType: AnnualGoalType;
  targetValue: number;
  unit: string | null;
}> = [
  {
    title: 'Emagrecer 12 kg',
    owner: 'vinicius',
    category: 'health',
    goalType: 'numeric',
    targetValue: 12,
    unit: 'kg',
  },
  {
    title: 'Ir à academia 150 dias',
    owner: 'couple',
    category: 'health',
    goalType: 'numeric',
    targetValue: 150,
    unit: 'dias',
  },
  {
    title: 'Ler 12 livros',
    owner: 'couple',
    category: 'study',
    goalType: 'numeric',
    targetValue: 12,
    unit: 'livros',
  },
  {
    title: 'Fazer uma viagem juntos',
    owner: 'couple',
    category: 'travel',
    goalType: 'checklist',
    targetValue: 1,
    unit: null,
  },
  {
    title: 'Check-up médico completo',
    owner: 'couple',
    category: 'health',
    goalType: 'checklist',
    targetValue: 1,
    unit: null,
  },
];

function getDefaultPlanningYear(): number {
  const now = new Date();
  return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
}

function formatMetric(value: number, unit: string | null): string {
  const formatted = Number.isInteger(value)
    ? String(value)
    : value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return unit ? `${formatted} ${unit}` : formatted;
}

function parseDecimalInput(raw: string): number | null {
  const normalized = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!normalized) return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

interface AnnualPlanTabProps {
  onOpenSettings?: () => void;
}

export function AnnualPlanTab({ onOpenSettings }: AnnualPlanTabProps = {}) {
  const [year, setYear] = useState<number>(getDefaultPlanningYear);
  const [ownerFilter, setOwnerFilter] = useState<'all' | AnnualGoalOwner>('all');
  const [planSettings, setPlanSettings] = useState<AnnualPlanSettings>(DEFAULT_PLAN_SETTINGS);
  const [data, setData] = useState<AnnualGoalsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form modal (criar/editar)
  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<AnnualGoal | null>(null);
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState<AnnualGoalOwner>('couple');
  const [category, setCategory] = useState<AnnualGoalCategory>('health');
  const [goalType, setGoalType] = useState<AnnualGoalType>('numeric');
  const [targetInput, setTargetInput] = useState('10');
  const [currentInput, setCurrentInput] = useState('0');
  const [initialInput, setInitialInput] = useState('');
  const [unit, setUnit] = useState('kg');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');

  // Check-in modal
  const [checkinTarget, setCheckinTarget] = useState<AnnualGoal | null>(null);
  const [checkinValueInput, setCheckinValueInput] = useState('');
  const [checkinDate, setCheckinDate] = useState(todayDateKey);
  const [checkinNotes, setCheckinNotes] = useState('');

  // History modal
  const [historyTarget, setHistoryTarget] = useState<{
    goal: AnnualGoal;
    checkins: AnnualGoalCheckin[];
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchAnnualGoals(year, ownerFilter);
      setData(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar plano anual.');
    } finally {
      setLoading(false);
    }
  }, [year, ownerFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void fetchAnnualPlanSettings()
      .then((loaded) => setPlanSettings(loaded))
      .catch(() => {
        // Mantém padrões seguros caso a leitura falhe momentaneamente.
      });
  }, []);

  const isIndividual = planSettings.mode === 'individual';

  const ownerLabels: Record<AnnualGoalOwner, string> = {
    couple: planSettings.coupleLabel,
    vinicius: planSettings.person1Label,
    luiza: planSettings.person2Label,
  };

  function openCreateModal(preset?: (typeof QUICK_IDEAS)[number]) {
    setError(null);
    setEditingGoal(null);
    setTitle(preset?.title ?? '');
    setOwner(
      isIndividual
        ? 'vinicius'
        : preset?.owner ?? (ownerFilter === 'all' ? 'couple' : ownerFilter),
    );
    setCategory(preset?.category ?? 'health');
    setGoalType(preset?.goalType ?? 'numeric');
    setTargetInput(preset ? String(preset.targetValue) : '10');
    setCurrentInput('0');
    setInitialInput('');
    setUnit(preset?.unit ?? 'kg');
    setTargetDate('');
    setNotes('');
    setFormOpen(true);
  }

  function openEditModal(goal: AnnualGoal) {
    setError(null);
    setEditingGoal(goal);
    setTitle(goal.title);
    setOwner(goal.owner);
    setCategory(goal.category);
    setGoalType(goal.goalType);
    setTargetInput(String(goal.targetValue).replace('.', ','));
    setCurrentInput(String(goal.currentValue).replace('.', ','));
    setInitialInput(
      goal.initialValue !== null ? String(goal.initialValue).replace('.', ',') : '',
    );
    setUnit(goal.unit ?? '');
    setTargetDate(goal.targetDate ?? '');
    setNotes(goal.notes ?? '');
    setFormOpen(true);
  }

  async function handleSaveGoal(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const parsedTarget = goalType === 'numeric' ? parseDecimalInput(targetInput) : 1;
    const parsedCurrent = goalType === 'numeric' ? (parseDecimalInput(currentInput) ?? 0) : 0;
    const parsedInitial =
      goalType === 'numeric' && initialInput.trim() ? parseDecimalInput(initialInput) : null;

    if (goalType === 'numeric' && (parsedTarget === null || parsedTarget <= 0)) {
      setError('Informe um valor alvo maior que zero.');
      return;
    }
    if (goalType === 'numeric' && parsedCurrent < 0) {
      setError('O valor atual não pode ser negativo.');
      return;
    }

    try {
      if (editingGoal) {
        await updateAnnualGoal(editingGoal.id, {
          title: title.trim(),
          owner,
          category,
          targetValue: parsedTarget ?? undefined,
          currentValue: parsedCurrent,
          initialValue: parsedInitial,
          unit: goalType === 'numeric' ? unit.trim() || null : null,
          targetDate: targetDate.trim() || null,
          notes: notes.trim() || null,
        });
      } else {
        await createAnnualGoal({
          year,
          title: title.trim(),
          owner,
          category,
          goalType,
          targetValue: parsedTarget ?? 1,
          currentValue: parsedCurrent,
          initialValue: parsedInitial,
          unit: goalType === 'numeric' ? unit.trim() || null : null,
          targetDate: targetDate.trim() || null,
          notes: notes.trim() || null,
        });
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar meta.');
    }
  }

  async function handleToggleChecklist(goal: AnnualGoal) {
    setError(null);
    try {
      await updateAnnualGoal(goal.id, { isCompleted: !goal.isCompleted });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar meta.');
    }
  }

  async function handleRecordCheckin(event: FormEvent) {
    event.preventDefault();
    if (!checkinTarget) return;
    setError(null);

    const value = parseDecimalInput(checkinValueInput);
    if (value === null || value < 0) {
      setError('Informe um valor válido (maior ou igual a zero).');
      return;
    }

    try {
      await recordAnnualGoalCheckin(checkinTarget.id, {
        value,
        checkinDate,
        notes: checkinNotes.trim() || null,
      });
      setCheckinTarget(null);
      setCheckinValueInput('');
      setCheckinNotes('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar progresso.');
    }
  }

  async function openHistory(goal: AnnualGoal) {
    setError(null);
    try {
      const checkins = await fetchAnnualGoalCheckins(goal.id);
      setHistoryTarget({ goal, checkins });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar histórico.');
    }
  }

  const items = data?.items ?? [];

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
            Sonhos &amp; Objetivos
          </p>
          <h1 className="font-brand mt-0.5 text-2xl font-bold tracking-tight">
            Plano anual · {year}
          </h1>
          <p className="mt-0.5 text-sm text-[var(--m-text-secondary)]">
            {isIndividual
              ? 'Suas metas anuais separadas do extrato financeiro.'
              : 'Metas pessoais e do casal separadas do extrato financeiro.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="m-btn-secondary !min-h-[40px] !px-3 text-xs"
              title="Alterar modo e nomes em Configurações"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Configurações
            </button>
          )}

          <div
            className="inline-flex items-center rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--m-surface-card)',
              borderColor: 'var(--m-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setYear((prev) => prev - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--m-surface-card-hover)]"
              aria-label="Ano anterior"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-14 text-center text-sm font-semibold tabular-nums">{year}</span>
            <button
              type="button"
              onClick={() => setYear((prev) => prev + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--m-surface-card-hover)]"
              aria-label="Próximo ano"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button type="button" onClick={() => openCreateModal()} className="m-btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova meta
          </button>
        </div>
      </header>

      <section className="m-balance-card grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
        <div>
          <span className="text-xs text-[var(--m-text-secondary)]">Total de metas</span>
          <p className="font-brand mt-1 text-2xl font-bold tabular-nums">
            {data?.totalCount ?? 0}
          </p>
        </div>
        <div>
          <span className="text-xs text-[var(--m-text-secondary)]">Concluídas</span>
          <p className="font-brand mt-1 text-2xl font-bold tabular-nums text-[var(--app-income)]">
            {data?.completedCount ?? 0}
          </p>
        </div>
        <div className="flex flex-col justify-center">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-[var(--m-text-secondary)]">Progresso geral</span>
            <span className="tabular-nums font-semibold text-[var(--m-primary)]">
              {data?.overallProgressPercent ?? 0}%
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--m-surface-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${data?.overallProgressPercent ?? 0}%`,
                backgroundColor: 'var(--m-primary)',
              }}
            />
          </div>
        </div>
      </section>

      {!isIndividual && (
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'couple', label: ownerLabels.couple },
              { id: 'vinicius', label: ownerLabels.vinicius },
              { id: 'luiza', label: ownerLabels.luiza },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setOwnerFilter(tab.id)}
              className={ownerFilter === tab.id ? 'm-btn-primary text-xs' : 'm-btn-secondary text-xs'}
            >
              {tab.id === 'couple' && <Heart className="h-3.5 w-3.5" aria-hidden="true" />}
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="m-skeleton h-36 w-full" />
          <div className="m-skeleton h-36 w-full" />
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            icon={Target}
            title={`Nenhuma meta para ${year}`}
            description={
              isIndividual
                ? 'Planeje saúde, viagens, leituras e objetivos para conquistar neste ano.'
                : 'Planeje saúde, viagens, leituras e objetivos para conquistar em conjunto.'
            }
            action={
              <button type="button" onClick={() => openCreateModal()} className="m-btn-primary">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Criar primeira meta
              </button>
            }
          />

          <section className="m-card p-5">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--m-primary)]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Ideias rápidas para começar
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_IDEAS.map((idea) => (
                <button
                  key={idea.title}
                  type="button"
                  onClick={() => openCreateModal(idea)}
                  className="m-btn-secondary text-xs"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {idea.title}
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((goal) => {
            const catInfo = CATEGORY_META[goal.category];

            return (
              <div
                key={goal.id}
                className="m-card flex flex-col justify-between p-5"
                style={{ opacity: goal.isCompleted ? 0.92 : 1 }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                          style={{ backgroundColor: catInfo.color }}
                        >
                          {catInfo.label}
                        </span>
                        {!isIndividual && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--m-surface-subtle)',
                              color: OWNER_COLORS[goal.owner],
                            }}
                          >
                            {ownerLabels[goal.owner]}
                          </span>
                        )}
                        {goal.isCompleted && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--m-primary-container)',
                              color: 'var(--m-primary)',
                            }}
                          >
                            Concluída
                          </span>
                        )}
                      </div>

                      <h3
                        className={`font-brand mt-2 text-lg font-semibold ${
                          goal.isCompleted ? 'line-through opacity-75' : ''
                        }`}
                      >
                        {goal.title}
                      </h3>

                      {(goal.targetDate || goal.notes) && (
                        <p className="mt-0.5 text-xs text-[var(--m-text-secondary)]">
                          {goal.targetDate ? `Prazo: ${formatDateBr(goal.targetDate)}` : ''}
                          {goal.targetDate && goal.notes ? ' · ' : ''}
                          {goal.notes ?? ''}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      {goal.goalType === 'numeric' && (
                        <button
                          type="button"
                          onClick={() => void openHistory(goal)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
                          aria-label="Histórico de progresso"
                        >
                          <History className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(goal)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--m-text-secondary)] hover:text-[var(--m-primary)]"
                        aria-label="Editar meta"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteAnnualGoal(goal.id).then(load)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                        aria-label="Excluir meta"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {goal.goalType === 'numeric' && (() => {
                    const isDecreasing =
                      goal.initialValue !== null && goal.targetValue < goal.initialValue;
                    return (
                      <div className="mt-4 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium tabular-nums">
                            {isDecreasing
                              ? `${formatMetric(goal.currentValue, goal.unit)} → meta ${formatMetric(goal.targetValue, goal.unit)}`
                              : `${formatMetric(goal.currentValue, goal.unit)} de ${formatMetric(goal.targetValue, goal.unit)}`}
                          </span>
                          <span className="tabular-nums font-semibold text-[var(--m-primary)]">
                            {goal.progressPercent}%
                          </span>
                        </div>
                        <div
                          className="h-2 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: 'var(--m-surface-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${goal.progressPercent}%`,
                              backgroundColor: catInfo.color,
                            }}
                          />
                        </div>
                        {isDecreasing && goal.initialValue !== null && !goal.isCompleted && (
                          <p className="text-[11px] text-[var(--m-text-secondary)]">
                            Início: {formatMetric(goal.initialValue, goal.unit)} · Faltam{' '}
                            {formatMetric(
                              Math.max(0, Number((goal.currentValue - goal.targetValue).toFixed(2))),
                              goal.unit,
                            )}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <div
                  className="mt-4 flex flex-wrap gap-2 border-t pt-3"
                  style={{ borderColor: 'var(--m-border)' }}
                >
                  {goal.goalType === 'numeric' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckinTarget(goal);
                        setCheckinValueInput(String(goal.currentValue).replace('.', ','));
                        setCheckinDate(todayDateKey());
                        setCheckinNotes('');
                      }}
                      className="m-btn-primary flex-1 text-xs"
                    >
                      <TrendingUp className="h-4 w-4" aria-hidden="true" />
                      Atualizar progresso
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleToggleChecklist(goal)}
                      className={`flex-1 text-xs ${
                        goal.isCompleted ? 'm-btn-secondary' : 'm-btn-primary'
                      }`}
                    >
                      {goal.isCompleted ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Concluída (reabrir)
                        </>
                      ) : (
                        <>
                          <Circle className="h-4 w-4" aria-hidden="true" />
                          Marcar como concluída
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingGoal ? 'Editar meta' : `Nova meta para ${year}`}
      >
        <form onSubmit={(e) => void handleSaveGoal(e)} className="space-y-4">
          {!editingGoal && (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_IDEAS.map((idea) => (
                <button
                  key={idea.title}
                  type="button"
                  onClick={() => {
                    setTitle(idea.title);
                    setOwner(idea.owner);
                    setCategory(idea.category);
                    setGoalType(idea.goalType);
                    setTargetInput(String(idea.targetValue));
                    setUnit(idea.unit ?? '');
                  }}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-medium hover:border-[var(--m-primary)] hover:text-[var(--m-primary)]"
                  style={{ borderColor: 'var(--m-border)' }}
                >
                  {idea.title}
                </button>
              ))}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              {isIndividual ? 'O que você quer conquistar?' : 'O que vocês querem conquistar?'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Emagrecer 10 kg, Ler 12 livros, Viagem..."
              className="m-input"
            />
          </div>

          <div className={`grid gap-3 ${isIndividual ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {!isIndividual && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                  De quem é a meta?
                </label>
                <select
                  value={owner}
                  onChange={(e) => setOwner(e.target.value as AnnualGoalOwner)}
                  className="m-input"
                >
                  <option value="couple">{ownerLabels.couple}</option>
                  <option value="vinicius">{ownerLabels.vinicius}</option>
                  <option value="luiza">{ownerLabels.luiza}</option>
                </select>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Área
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AnnualGoalCategory)}
                className="m-input"
              >
                {Object.entries(CATEGORY_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!editingGoal && (
            <div
              className="grid grid-cols-2 gap-1.5 rounded-[12px] p-1"
              style={{ backgroundColor: 'var(--m-surface-card-hover)' }}
            >
              <button
                type="button"
                onClick={() => setGoalType('numeric')}
                className="min-h-[34px] rounded-[10px] text-xs font-semibold transition-colors"
                style={{
                  backgroundColor:
                    goalType === 'numeric' ? 'var(--m-surface-card)' : 'transparent',
                  color:
                    goalType === 'numeric' ? 'var(--m-text-primary)' : 'var(--m-text-secondary)',
                }}
              >
                Numérica (kg, dias, livros)
              </button>
              <button
                type="button"
                onClick={() => setGoalType('checklist')}
                className="min-h-[34px] rounded-[10px] text-xs font-semibold transition-colors"
                style={{
                  backgroundColor:
                    goalType === 'checklist' ? 'var(--m-surface-card)' : 'transparent',
                  color:
                    goalType === 'checklist' ? 'var(--m-text-primary)' : 'var(--m-text-secondary)',
                }}
              >
                Checklist (feito / pendente)
              </button>
            </div>
          )}

          {goalType === 'numeric' && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                  Inicial (opc.)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={initialInput}
                  onChange={(e) => setInitialInput(e.target.value)}
                  placeholder="Ex: 76"
                  className="m-input tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                  Atual
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={currentInput}
                  onChange={(e) => setCurrentInput(e.target.value)}
                  placeholder="0"
                  className="m-input tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                  Alvo
                </label>
                <input
                  type="text"
                  required
                  inputMode="decimal"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  placeholder="12"
                  className="m-input tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                  Unidade
                </label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="kg, dias..."
                  className="m-input"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <DatePickerField
              label="Prazo (opcional)"
              value={targetDate}
              onChange={setTargetDate}
            />
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Observações (opcional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Como vão fazer juntos..."
                className="m-input"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="m-btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="m-btn-primary">
              {editingGoal ? 'Salvar alterações' : 'Criar meta'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={checkinTarget !== null}
        onClose={() => setCheckinTarget(null)}
        title={checkinTarget ? `Atualizar · ${checkinTarget.title}` : 'Atualizar progresso'}
      >
        <form onSubmit={(e) => void handleRecordCheckin(e)} className="space-y-4">
          {checkinTarget && (
            <p className="text-xs text-[var(--m-text-secondary)]">
              Progresso atual:{' '}
              <strong className="text-[var(--m-text-primary)]">
                {formatMetric(checkinTarget.currentValue, checkinTarget.unit)}
              </strong>{' '}
              de {formatMetric(checkinTarget.targetValue, checkinTarget.unit)}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Novo valor acumulado{checkinTarget?.unit ? ` (${checkinTarget.unit})` : ''}
              </label>
              <input
                type="text"
                required
                inputMode="decimal"
                value={checkinValueInput}
                onChange={(e) => setCheckinValueInput(e.target.value)}
                className="m-input tabular-nums"
              />
            </div>
            <DatePickerField label="Data" value={checkinDate} onChange={setCheckinDate} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Nota (opcional)
            </label>
            <input
              type="text"
              value={checkinNotes}
              onChange={(e) => setCheckinNotes(e.target.value)}
              placeholder="Ex: Foco firme essa semana!"
              className="m-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCheckinTarget(null)}
              className="m-btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" className="m-btn-primary">
              Salvar progresso
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={historyTarget !== null}
        onClose={() => setHistoryTarget(null)}
        title={`Histórico — ${historyTarget?.goal.title ?? ''}`}
      >
        {historyTarget && historyTarget.checkins.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--m-text-secondary)]">
            Nenhuma atualização registrada ainda.
          </p>
        ) : (
          <ul className="divide-y text-sm" style={{ borderColor: 'var(--m-border)' }}>
            {historyTarget?.checkins.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between py-2.5"
                style={{ borderColor: 'var(--m-border)' }}
              >
                <div>
                  <p className="font-medium tabular-nums">
                    {formatMetric(item.value, historyTarget.goal.unit)}
                  </p>
                  <p className="text-xs text-[var(--m-text-secondary)]">
                    {formatDateBr(item.checkinDate)}
                    {item.notes ? ` · ${item.notes}` : ''}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
