import { Download, FileSpreadsheet, HardDriveDownload, Upload } from 'lucide-react';
import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import {
  commitCsvImport,
  fetchSavedBackups,
  previewCsvImport,
  type CsvPreviewResponse,
  type SavedBackupInfo,
} from '../../api/import-export';
import type { Account, Category, CreditCard, TransactionStatus } from '../../api/types';
import { MoneyValue } from '../../components/MoneyValue';
import { MonthPickerField } from '../../components/MonthPickerField';
import { formatDateBr } from '../../lib/format';

interface ImportExportPanelProps {
  month: string;
  categories: Category[];
  accounts: Account[];
  cards: CreditCard[];
  onImported: () => Promise<void>;
}

export function ImportExportPanel({
  month,
  categories,
  accounts,
  cards,
  onImported,
}: ImportExportPanelProps) {
  const [csvText, setCsvText] = useState('');
  const [invertSign, setInvertSign] = useState(false);
  const [preview, setPreview] = useState<CsvPreviewResponse | null>(null);
  const [status, setStatus] = useState<TransactionStatus>('paid');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [creditCardId, setCreditCardId] = useState('');
  const [competenceMonth, setCompetenceMonth] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedBackups, setSavedBackups] = useState<SavedBackupInfo[]>([]);

  const loadBackups = useCallback(async () => {
    try {
      const items = await fetchSavedBackups();
      setSavedBackups(items);
    } catch {
      // Silencioso para não poluir caso ainda não haja diretório
    }
  }, []);

  useEffect(() => {
    void loadBackups();
  }, [loadBackups]);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setPreview(null);
    setFeedback(null);
    setError(null);
  }

  async function handlePreview() {
    setError(null);
    setFeedback(null);
    try {
      const result = await previewCsvImport(
        csvText,
        invertSign
          ? {
              dateColumn: '',
              descriptionColumn: '',
              amountColumn: '',
              invertSign: true,
            }
          : undefined,
      );
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ler CSV.');
    }
  }

  async function handleCommit() {
    setError(null);
    setFeedback(null);
    try {
      const result = await commitCsvImport({
        csvText,
        mapping: invertSign
          ? {
              dateColumn: '',
              descriptionColumn: '',
              amountColumn: '',
              invertSign: true,
            }
          : undefined,
        status,
        categoryId: categoryId ? Number(categoryId) : null,
        accountId: accountId ? Number(accountId) : null,
        creditCardId: creditCardId ? Number(creditCardId) : null,
        competenceMonth: competenceMonth.trim() || undefined,
      });
      setFeedback(`${result.importedCount} lançamento(s) importado(s) com sucesso!`);
      setPreview(null);
      setCsvText('');
      await onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar CSV.');
    }
  }

  return (
    <section className="m-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-brand text-base font-semibold">Importação CSV &amp; Backup SQLite</h2>
          <p className="text-xs text-[var(--m-text-secondary)]">
            Importe extratos/faturas CSV ou faça download dos seus dados locais.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/import-export/csv/export?month=${encodeURIComponent(month)}`}
            className="m-btn-secondary"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Exportar {month} (.csv)
          </a>
          <a href="/api/import-export/backup" className="m-btn-primary">
            <Download className="h-4 w-4" aria-hidden="true" />
            Backup SQLite (.db)
          </a>
        </div>
      </div>

      {error && (
        <div
          className="mt-4 rounded-xl border px-3 py-2 text-xs"
          style={{ borderColor: 'var(--app-expense)', color: 'var(--app-expense)' }}
        >
          {error}
        </div>
      )}
      {feedback && (
        <div
          className="mt-4 rounded-xl border px-3 py-2 text-xs"
          style={{
            borderColor: 'var(--m-primary)',
            backgroundColor: 'var(--m-primary-container)',
            color: 'var(--m-primary)',
          }}
        >
          {feedback}
        </div>
      )}

      <div className="mt-4 space-y-3">
        <div
          className="rounded-xl border px-3.5 py-2.5 text-xs text-[var(--m-text-secondary)]"
          style={{
            borderColor: 'var(--m-border)',
            backgroundColor: 'var(--m-surface-card-hover)',
          }}
        >
          Formato esperado: colunas <strong>Data;Descricao;Valor</strong> (datas em{' '}
          <code>DD/MM/AAAA</code> ou <code>AAAA-MM-DD</code>; valores negativos para saídas e
          positivos para entradas).
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a href="/api/import-export/csv/template" className="m-btn-secondary">
            <Download className="h-4 w-4" aria-hidden="true" />
            Baixar modelo (.csv)
          </a>

          <label className="m-btn-secondary cursor-pointer">
            <Upload className="h-4 w-4" aria-hidden="true" />
            Selecionar arquivo .csv
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-[var(--m-text-secondary)]">
            <input
              type="checkbox"
              checked={invertSign}
              onChange={(e) => setInvertSign(e.target.checked)}
              className="h-4 w-4 accent-[var(--m-primary)]"
            />
            Inverter sinal (útil para faturas onde compras vêm positivas)
          </label>
        </div>

        <textarea
          rows={4}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder={'Cole o CSV aqui (ex: Data;Descrição;Valor\n07/12/2026;Mercado;-150,00)'}
          className="m-input min-h-[96px] font-mono text-xs"
        />

        <div className="grid gap-2 sm:grid-cols-4">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as TransactionStatus)}
            className="m-input"
          >
            <option value="paid">Importar como Pago</option>
            <option value="pending">Importar como Pendente</option>
          </select>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="m-input"
          >
            <option value="">Sem categoria padrão</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="m-input"
          >
            <option value="">Sem conta padrão</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>

          <select
            value={creditCardId}
            onChange={(e) => setCreditCardId(e.target.value)}
            className="m-input"
          >
            <option value="">Sem cartão padrão</option>
            {cards.map((card) => (
              <option key={card.id} value={card.id}>
                {card.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--m-text-secondary)]">Competência fixa (opcional):</span>
            <MonthPickerField
              value={competenceMonth}
              onChange={setCompetenceMonth}
              placeholder="Automática"
              clearable
              className="w-48"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!csvText.trim()}
              onClick={() => void handlePreview()}
              className="m-btn-secondary"
            >
              Pré-visualizar
            </button>
            {preview && preview.rows.length > 0 && (
              <button type="button" onClick={() => void handleCommit()} className="m-btn-primary">
                Importar {preview.rows.length} linha(s)
              </button>
            )}
          </div>
        </div>

        {preview && (
          <div
            className="mt-3 space-y-2 rounded-xl border p-4 text-xs"
            style={{ borderColor: 'var(--m-border)' }}
          >
            <p className="font-semibold">
              Prévia: {preview.rows.length} válida(s), {preview.errors.length} erro(s)
            </p>
            {preview.errors.length > 0 && (
              <ul className="space-y-0.5 text-[var(--app-expense)]">
                {preview.errors.slice(0, 5).map((e) => (
                  <li key={e.lineNumber}>
                    Linha {e.lineNumber}: {e.message}
                  </li>
                ))}
              </ul>
            )}
            <div
              className="max-h-48 divide-y overflow-y-auto"
              style={{ borderColor: 'var(--m-border)' }}
            >
              {preview.rows.slice(0, 20).map((row) => (
                <div
                  key={row.lineNumber}
                  className="flex items-center justify-between py-2"
                  style={{ borderColor: 'var(--m-border)' }}
                >
                  <span>
                    {formatDateBr(row.transactionDate)} — {row.description}
                  </span>
                  <span
                    className={
                      row.type === 'income'
                        ? 'font-semibold text-[var(--app-income)]'
                        : 'font-semibold text-[var(--app-expense)]'
                    }
                  >
                    <MoneyValue
                      cents={row.type === 'income' ? row.amountCents : -row.amountCents}
                      signed
                    />
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div
        className="mt-6 border-t pt-5"
        style={{ borderColor: 'var(--m-border)' }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-brand flex items-center gap-2 text-sm font-semibold">
              <HardDriveDownload className="h-4 w-4 text-[var(--m-primary)]" aria-hidden="true" />
              Backups automáticos salvos (./data/backups)
            </h3>
            <p className="text-xs text-[var(--m-text-secondary)]">
              Gerados automaticamente ao fechar o app/Docker e ao clicar em Fazer backup.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadBackups()}
            className="text-xs font-semibold text-[var(--m-primary)] hover:underline"
          >
            Atualizar
          </button>
        </div>

        {savedBackups.length === 0 ? (
          <p className="text-xs text-[var(--m-text-secondary)]">
            Nenhum backup automático gravado ainda.
          </p>
        ) : (
          <ul className="divide-y text-xs" style={{ borderColor: 'var(--m-border)' }}>
            {savedBackups.map((item) => (
              <li
                key={item.filename}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
                style={{ borderColor: 'var(--m-border)' }}
              >
                <span className="font-mono">{item.filename}</span>
                <div className="flex items-center gap-3">
                  <span className="tabular-nums text-[var(--m-text-secondary)]">
                    {Math.round(item.sizeBytes / 1024)} KB
                  </span>
                  <a
                    href={`/api/import-export/backups/${encodeURIComponent(item.filename)}`}
                    className="font-semibold text-[var(--m-primary)] hover:underline"
                  >
                    Baixar
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
