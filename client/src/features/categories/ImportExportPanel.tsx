import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import {
  commitCsvImport,
  previewCsvImport,
  type CsvPreviewResponse,
} from '../../api/import-export';
import type { Account, Category, CreditCard, TransactionStatus } from '../../api/types';
import { formatCents, formatDateBr } from '../../lib/format';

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
    <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Importação CSV &amp; Backup SQLite</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Importe extratos/faturas CSV ou faça download dos seus dados locais.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/import-export/csv/export?month=${encodeURIComponent(month)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Exportar {month} (.csv)
          </a>
          <a
            href="/api/import-export/backup"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Backup SQLite (.db)
          </a>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <Upload className="h-3.5 w-3.5" />
            Selecionar arquivo .csv
            <input type="file" accept=".csv,text/csv" onChange={(e) => void handleFileChange(e)} className="hidden" />
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={invertSign}
              onChange={(e) => setInvertSign(e.target.checked)}
              className="rounded border-slate-300"
            />
            Inverter sinal (útil para faturas onde compras vêm positivas)
          </label>
        </div>

        <textarea
          rows={4}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder={'Cole o CSV aqui (ex: Data;Descrição;Valor\n07/12/2026;Mercado;-150,00)'}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
        />

        <div className="grid gap-2 sm:grid-cols-4">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as TransactionStatus)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="paid">Importar como Pago</option>
            <option value="pending">Importar como Pendente</option>
          </select>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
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
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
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
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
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
            <span className="text-slate-500 dark:text-slate-400">Competência fixa (opcional):</span>
            <input
              type="month"
              value={competenceMonth}
              onChange={(e) => setCompetenceMonth(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!csvText.trim()}
              onClick={() => void handlePreview()}
              className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Pré-visualizar
            </button>
            {preview && preview.rows.length > 0 && (
              <button
                type="button"
                onClick={() => void handleCommit()}
                className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Importar {preview.rows.length} linha(s)
              </button>
            )}
          </div>
        </div>

        {preview && (
          <div className="mt-3 space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
            <p className="font-medium">
              Prévia: {preview.rows.length} válida(s), {preview.errors.length} erro(s)
            </p>
            {preview.errors.length > 0 && (
              <ul className="space-y-0.5 text-rose-600 dark:text-rose-400">
                {preview.errors.slice(0, 5).map((e) => (
                  <li key={e.lineNumber}>
                    Linha {e.lineNumber}: {e.message}
                  </li>
                ))}
              </ul>
            )}
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {preview.rows.slice(0, 20).map((row) => (
                <div key={row.lineNumber} className="flex items-center justify-between py-1.5">
                  <span>
                    {formatDateBr(row.transactionDate)} — {row.description}
                  </span>
                  <span
                    className={
                      row.type === 'income'
                        ? 'font-medium text-emerald-600 dark:text-emerald-400'
                        : 'font-medium text-rose-600 dark:text-rose-400'
                    }
                  >
                    {row.type === 'income' ? '+' : '-'}
                    {formatCents(row.amountCents)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
