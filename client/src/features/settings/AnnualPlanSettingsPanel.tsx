import { Loader2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  fetchAnnualPlanSettings,
  updateAnnualPlanSettings,
  type AnnualPlanMode,
} from '../../api/settings';

export function AnnualPlanSettingsPanel() {
  const [mode, setMode] = useState<AnnualPlanMode>('couple');
  const [coupleLabel, setCoupleLabel] = useState('Casal');
  const [person1Label, setPerson1Label] = useState('Pessoa 1');
  const [person2Label, setPerson2Label] = useState('Pessoa 2');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchAnnualPlanSettings()
      .then((loaded) => {
        setMode(loaded.mode);
        setCoupleLabel(loaded.coupleLabel);
        setPerson1Label(loaded.person1Label);
        setPerson2Label(loaded.person2Label);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Erro ao carregar preferências do plano anual.');
      });
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await updateAnnualPlanSettings({
        mode,
        coupleLabel,
        person1Label,
        person2Label,
      });
      setMode(updated.mode);
      setCoupleLabel(updated.coupleLabel);
      setPerson1Label(updated.person1Label);
      setPerson2Label(updated.person2Label);
      setFeedback('Preferências do plano anual salvas!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar preferências do plano anual.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="m-card space-y-4 p-5 sm:p-6">
      <div>
        <h2 className="font-brand text-base font-semibold">Plano anual (Metas)</h2>
        <p className="mt-0.5 text-xs text-[var(--m-text-secondary)]">
          Escolha se o plano anual será usado de forma individual ou em casal e personalize os nomes exibidos.
        </p>
      </div>

      {error && (
        <div
          className="rounded-xl border px-3 py-2 text-xs"
          style={{ borderColor: 'var(--app-expense)', color: 'var(--app-expense)' }}
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          className="rounded-xl border px-3 py-2 text-xs"
          style={{
            borderColor: 'var(--m-primary)',
            backgroundColor: 'var(--m-primary-container)',
            color: 'var(--m-primary)',
          }}
        >
          {feedback}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div
          className="grid max-w-sm grid-cols-2 gap-1.5 rounded-[12px] p-1"
          style={{ backgroundColor: 'var(--m-surface-card-hover)' }}
        >
          <button
            type="button"
            onClick={() => setMode('couple')}
            className="min-h-[38px] rounded-[10px] text-xs font-semibold transition-colors"
            style={{
              backgroundColor: mode === 'couple' ? 'var(--m-primary)' : 'transparent',
              color: mode === 'couple' ? 'var(--m-on-primary)' : 'var(--m-text-secondary)',
            }}
          >
            Casal (2 pessoas)
          </button>
          <button
            type="button"
            onClick={() => setMode('individual')}
            className="min-h-[38px] rounded-[10px] text-xs font-semibold transition-colors"
            style={{
              backgroundColor: mode === 'individual' ? 'var(--m-primary)' : 'transparent',
              color: mode === 'individual' ? 'var(--m-on-primary)' : 'var(--m-text-secondary)',
            }}
          >
            Individual
          </button>
        </div>

        {mode === 'individual' ? (
          <p className="text-xs text-[var(--m-text-secondary)]">
            No modo individual, filtros e etiquetas de responsável ficam ocultos para manter a tela mais limpa.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Rótulo conjunto
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={coupleLabel}
                onChange={(e) => setCoupleLabel(e.target.value)}
                placeholder="Casal"
                className="m-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Pessoa 1
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={person1Label}
                onChange={(e) => setPerson1Label(e.target.value)}
                placeholder="Pessoa 1"
                className="m-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Pessoa 2
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={person2Label}
                onChange={(e) => setPerson2Label(e.target.value)}
                placeholder="Pessoa 2"
                className="m-input"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="m-btn-primary">
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Salvar preferências
          </button>
        </div>
      </form>
    </section>
  );
}
