import { useEffect, useState } from 'react';
import { createCategory, type SaveCategoryPayload } from './api/categories';
import { triggerBackupSnapshot } from './api/import-export';
import {
  createInstallmentPurchase,
  type CreateInstallmentPayload,
  type InstallmentAdvanceSuggestion,
} from './api/installments';
import { createRecurrence, type SaveRecurrencePayload } from './api/recurrences';
import {
  createTransaction,
  deleteTransaction,
  toggleTransactionStatus,
  updateTransaction,
  type SaveTransactionPayload,
} from './api/transactions';
import type { Transaction, TransactionType } from './api/types';
import { ErrorToast } from './components/ErrorToast';
import { Shell, type NavId } from './components/Shell';
import { AnnualPlanTab } from './features/annual-plan/AnnualPlanTab';
import { AdvanceInstallmentModal } from './features/cards/AdvanceInstallmentModal';
import { CardsTab } from './features/cards/CardsTab';
import { CategoriesTab } from './features/categories/CategoriesTab';
import { SavingsBoxesTab } from './features/goals/SavingsBoxesTab';
import { OverviewTab } from './features/overview/OverviewTab';
import { PlansTab } from './features/plans/PlansTab';
import { ProjectionTab } from './features/projection/ProjectionTab';
import { SettingsTab } from './features/settings/SettingsTab';
import { TransactionFormModal } from './features/transactions/TransactionFormModal';
import { TransactionsTab } from './features/transactions/TransactionsTab';
import { useMonthlyData } from './hooks/useMonthlyData';
import { currentMonthKey } from './lib/format';

export default function App() {
  const [month, setMonth] = useState<string>(currentMonthKey);
  const [activeTab, setActiveTab] = useState<NavId>('overview');
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('financeiro:theme') === 'dark';
  });
  const [isPrivate, setIsPrivate] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('financeiro:privacy') === 'true';
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [presetType, setPresetType] = useState<TransactionType>('expense');
  const [presetRecurring, setPresetRecurring] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [suggestedAdvance, setSuggestedAdvance] = useState<InstallmentAdvanceSuggestion | null>(null);
  const [backupStatus, setBackupStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const {
    health,
    overview,
    transactions,
    categories,
    accounts,
    cards,
    installmentGroups,
    installmentSummaries,
    installmentSuggestions,
    projection6m,
    plans,
    savingsBoxes,
    loading,
    error,
    reload,
  } = useMonthlyData(month);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('financeiro:theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    localStorage.setItem('financeiro:privacy', String(isPrivate));
  }, [isPrivate]);

  useEffect(() => {
    function handlePageHide() {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon('/api/import-export/backup/snapshot');
      }
    }
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  async function handleQuickBackup() {
    if (backupStatus === 'saving') return;
    setBackupStatus('saving');
    try {
      const result = await triggerBackupSnapshot(true);
      const downloadUrl = result.backup
        ? `/api/import-export/backups/${encodeURIComponent(result.backup.filename)}`
        : '/api/import-export/backup';
      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.download = result.backup?.filename ?? 'financeiro-backup.db';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setBackupStatus('saved');
      window.setTimeout(() => setBackupStatus('idle'), 2500);
    } catch {
      setBackupStatus('idle');
    }
  }

  function openNewTransaction(type: TransactionType = 'expense', recurring = false) {
    setEditingTx(null);
    setPresetType(type);
    setPresetRecurring(recurring);
    setModalOpen(true);
  }

  async function handleSaveTransaction(payload: SaveTransactionPayload, editingId?: number) {
    if (editingId) {
      await updateTransaction(editingId, payload);
    } else {
      await createTransaction(payload);
    }
    await reload();
  }

  async function handleSaveRecurring(payload: SaveRecurrencePayload) {
    await createRecurrence(payload);
    await reload();
  }

  async function handleSaveInstallment(payload: CreateInstallmentPayload) {
    await createInstallmentPurchase(payload);
    await reload();
  }

  async function handleQuickCreateCategory(payload: SaveCategoryPayload) {
    const created = await createCategory(payload);
    await reload();
    return created;
  }

  async function handleToggleStatus(tx: Transaction) {
    const nextStatus = tx.status === 'paid' ? 'pending' : 'paid';
    await toggleTransactionStatus(tx.id, nextStatus);
    await reload();
  }

  async function handleDeleteTransaction(id: number) {
    await deleteTransaction(id);
    await reload();
  }

  return (
    <>
      <Shell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        month={month}
        onChangeMonth={setMonth}
        dark={dark}
        onToggleTheme={() => setDark((prev) => !prev)}
        dbConnected={health?.database === 'ok'}
      >
        {activeTab === 'overview' && (
          <OverviewTab
            month={month}
            loading={loading}
            isPrivate={isPrivate}
            onTogglePrivacy={() => setIsPrivate((prev) => !prev)}
            overview={overview}
            transactions={transactions}
            categories={categories}
            accounts={accounts}
            cards={cards}
            projection6m={projection6m}
            plans={plans}
            savingsBoxes={savingsBoxes}
            installmentSuggestions={installmentSuggestions}
            onAdvanceSuggestion={setSuggestedAdvance}
            onNewTransaction={openNewTransaction}
            onToggleStatus={handleToggleStatus}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionsTab
            month={month}
            isPrivate={isPrivate}
            transactions={transactions}
            categories={categories}
            accounts={accounts}
            cards={cards}
            onNew={() => openNewTransaction('expense', false)}
            onNewRecurring={() => openNewTransaction('expense', true)}
            onEdit={(tx) => {
              setEditingTx(tx);
              setPresetRecurring(false);
              setModalOpen(true);
            }}
            onToggleStatus={handleToggleStatus}
            onDelete={handleDeleteTransaction}
          />
        )}

        {activeTab === 'cards' && (
          <CardsTab
            month={month}
            isPrivate={isPrivate}
            cards={cards}
            categories={categories}
            installmentGroups={installmentGroups}
            installmentSummaries={installmentSummaries}
            installmentSuggestions={installmentSuggestions}
            onRefresh={reload}
            onCreateCategory={handleQuickCreateCategory}
          />
        )}

        {activeTab === 'plans' && (
          <PlansTab
            month={month}
            isPrivate={isPrivate}
            categories={categories}
            cards={cards}
            onRefreshGlobal={reload}
            onCreateCategory={handleQuickCreateCategory}
          />
        )}

        {activeTab === 'goals' && (
          <SavingsBoxesTab
            isPrivate={isPrivate}
            boxes={savingsBoxes.items}
            totalSavedCents={savingsBoxes.totalSavedCents}
            totalTargetCents={savingsBoxes.totalTargetCents}
            onRefresh={reload}
          />
        )}

        {activeTab === 'annual' && (
          <AnnualPlanTab onOpenSettings={() => setActiveTab('settings')} />
        )}

        {activeTab === 'projection' && (
          <ProjectionTab
            month={month}
            isPrivate={isPrivate}
            categories={categories}
            cards={cards}
            onRefreshGlobal={reload}
            onCreateCategory={handleQuickCreateCategory}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesTab
            categories={categories}
            accounts={accounts}
            onRefresh={reload}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            month={month}
            dark={dark}
            onToggleTheme={() => setDark((prev) => !prev)}
            isPrivate={isPrivate}
            onTogglePrivacy={() => setIsPrivate((prev) => !prev)}
            onQuickBackup={() => void handleQuickBackup()}
            backupStatus={backupStatus}
            categories={categories}
            accounts={accounts}
            cards={cards}
            onRefresh={reload}
          />
        )}
      </Shell>

      <TransactionFormModal
        open={modalOpen}
        defaultMonth={month}
        presetType={presetType}
        presetRecurring={presetRecurring}
        editing={editingTx}
        categories={categories}
        accounts={accounts}
        cards={cards}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveTransaction}
        onSubmitInstallment={handleSaveInstallment}
        onSubmitRecurring={handleSaveRecurring}
        onCreateCategory={handleQuickCreateCategory}
      />

      <AdvanceInstallmentModal
        open={suggestedAdvance !== null}
        groupId={suggestedAdvance?.groupId ?? null}
        defaultMonth={month}
        initialCount={suggestedAdvance?.suggestedCount}
        initialTransactionIds={suggestedAdvance?.transactionIds}
        safeAvailableCents={installmentSuggestions?.safeAvailableCents}
        isPrivate={isPrivate}
        onClose={() => setSuggestedAdvance(null)}
        onAdvanced={reload}
      />

      <ErrorToast message={error} onRetry={() => void reload()} />
    </>
  );
}
