import { useCallback, useEffect, useState } from 'react';
import { fetchAccounts } from '../api/accounts';
import { fetchCategories } from '../api/categories';
import { fetchCreditCards } from '../api/credit-cards';
import {
  fetchInstallmentSuggestions,
  fetchInstallmentsOverview,
  type InstallmentGroup,
  type InstallmentGroupSummary,
  type InstallmentSuggestionsResponse,
} from '../api/installments';
import { fetchHealth, fetchOverview } from '../api/overview';
import { fetchProjection, type MonthlyProjectionPoint } from '../api/projection';
import { fetchPurchasePlans, type PurchasePlan } from '../api/purchase-plans';
import { fetchSavingsBoxes, type SavingsBoxesResponse } from '../api/savings-boxes';
import { fetchTransactions } from '../api/transactions';
import type {
  Account,
  Category,
  CreditCard,
  HealthResponse,
  OverviewResponse,
  Transaction,
} from '../api/types';

export function useMonthlyData(month: string) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [installmentGroups, setInstallmentGroups] = useState<InstallmentGroup[]>([]);
  const [installmentSummaries, setInstallmentSummaries] = useState<InstallmentGroupSummary[]>([]);
  const [installmentSuggestions, setInstallmentSuggestions] =
    useState<InstallmentSuggestionsResponse | null>(null);
  const [projection6m, setProjection6m] = useState<MonthlyProjectionPoint[]>([]);
  const [plans, setPlans] = useState<PurchasePlan[]>([]);
  const [savingsBoxes, setSavingsBoxes] = useState<SavingsBoxesResponse>({
    items: [],
    totalSavedCents: 0,
    totalTargetCents: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        healthData,
        overviewData,
        txData,
        catData,
        accData,
        cardData,
        instData,
        suggestionsData,
        projData,
        plansData,
        savingsData,
      ] = await Promise.all([
        fetchHealth(),
        fetchOverview(month),
        fetchTransactions({ month }),
        fetchCategories(),
        fetchAccounts(),
        fetchCreditCards(),
        fetchInstallmentsOverview(month),
        fetchInstallmentSuggestions(month),
        fetchProjection(month, 6),
        fetchPurchasePlans(),
        fetchSavingsBoxes(),
      ]);
      setHealth(healthData);
      setOverview(overviewData);
      setTransactions(txData);
      setCategories(catData);
      setAccounts(accData);
      setCards(cardData);
      setInstallmentGroups(instData.items);
      setInstallmentSummaries(instData.summaries);
      setInstallmentSuggestions(suggestionsData);
      setProjection6m(projData.points);
      setPlans(plansData);
      setSavingsBoxes(savingsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os dados.');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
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
  };
}
