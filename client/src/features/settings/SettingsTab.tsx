import { Bot, Check, Database, Download, Eye, EyeOff, Moon, Settings, Sun } from 'lucide-react';
import { useState } from 'react';
import type { Account, Category, CreditCard } from '../../api/types';
import { ImportExportPanel } from '../categories/ImportExportPanel';
import { AnnualPlanSettingsPanel } from './AnnualPlanSettingsPanel';
import { TelegramSettingsPanel } from './TelegramSettingsPanel';

type SettingsSection = 'general' | 'telegram' | 'data';

interface SettingsTabProps {
  month: string;
  dark: boolean;
  onToggleTheme: () => void;
  isPrivate: boolean;
  onTogglePrivacy: () => void;
  onQuickBackup: () => void;
  backupStatus: 'idle' | 'saving' | 'saved';
  categories: Category[];
  accounts: Account[];
  cards: CreditCard[];
  onRefresh: () => Promise<void>;
}

const SECTION_TABS: Array<{ id: SettingsSection; label: string; icon: typeof Settings }> = [
  { id: 'general', label: 'Geral', icon: Settings },
  { id: 'telegram', label: 'Telegram', icon: Bot },
  { id: 'data', label: 'Backup & CSV', icon: Database },
];

export function SettingsTab({
  month,
  dark,
  onToggleTheme,
  isPrivate,
  onTogglePrivacy,
  onQuickBackup,
  backupStatus,
  categories,
  accounts,
  cards,
  onRefresh,
}: SettingsTabProps) {
  const [section, setSection] = useState<SettingsSection>('general');

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--m-primary)]">
          Preferências do Sistema
        </p>
        <h1 className="font-brand mt-0.5 text-2xl font-bold tracking-tight">
          Configurações
        </h1>
        <p className="mt-0.5 text-sm text-[var(--m-text-secondary)]">
          Ajuste aparência, privacidade, plano anual, Bot do Telegram e backups em um só lugar.
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {SECTION_TABS.map(({ id, label, icon: Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={active ? 'm-btn-primary text-xs' : 'm-btn-secondary text-xs'}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {section === 'general' && (
        <div className="space-y-6">
          <section className="m-card divide-y p-5 sm:p-6" style={{ borderColor: 'var(--m-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <div>
                <h2 className="font-brand text-base font-semibold">Privacidade dos valores</h2>
                <p className="mt-0.5 text-xs text-[var(--m-text-secondary)]">
                  Oculte os valores em reais nas telas quando estiver em público ou compartilhando a tela.
                </p>
              </div>
              <button
                type="button"
                onClick={onTogglePrivacy}
                aria-pressed={isPrivate}
                className="m-btn-secondary"
              >
                {isPrivate ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
                {isPrivate ? 'Mostrar valores' : 'Ocultar valores'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <h2 className="font-brand text-base font-semibold">Aparência</h2>
                <p className="mt-0.5 text-xs text-[var(--m-text-secondary)]">
                  Alterne entre o tema claro e o tema escuro (também disponível no menu lateral).
                </p>
              </div>
              <button type="button" onClick={onToggleTheme} className="m-btn-secondary">
                {dark ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
                {dark ? 'Modo Claro' : 'Modo Escuro'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <div>
                <h2 className="font-brand text-base font-semibold">Backup rápido</h2>
                <p className="mt-0.5 text-xs text-[var(--m-text-secondary)]">
                  Salve imediatamente uma cópia segura do seu banco SQLite local em <code>data/backups/</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={onQuickBackup}
                disabled={backupStatus === 'saving'}
                className="m-btn-primary disabled:opacity-60"
              >
                {backupStatus === 'saved' ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                {backupStatus === 'saving'
                  ? 'Gerando backup...'
                  : backupStatus === 'saved'
                    ? 'Backup salvo!'
                    : 'Fazer backup agora'}
              </button>
            </div>
          </section>

          <AnnualPlanSettingsPanel />
        </div>
      )}

      {section === 'telegram' && <TelegramSettingsPanel />}

      {section === 'data' && (
        <ImportExportPanel
          month={month}
          categories={categories}
          accounts={accounts}
          cards={cards}
          onImported={onRefresh}
        />
      )}
    </div>
  );
}
