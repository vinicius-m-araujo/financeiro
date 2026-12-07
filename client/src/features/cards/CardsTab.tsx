import { CheckCircle2, CreditCard as CardIcon, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  createCreditCard,
  deleteCreditCard,
  fetchCardInvoice,
  payCardInvoice,
  type CardInvoiceResponse,
} from '../../api/credit-cards';
import {
  createInstallmentPurchase,
  deleteInstallmentGroup,
  type InstallmentGroup,
} from '../../api/installments';
import type { Category, CreditCard } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import {
  formatCents,
  formatDateBr,
  formatMonthLabel,
  parseBrlInputToCents,
  previewInvoiceMonth,
  todayDateKey,
} from '../../lib/format';

interface CardsTabProps {
  month: string;
  cards: CreditCard[];
  categories: Category[];
  installmentGroups: InstallmentGroup[];
  onRefresh: () => Promise<void>;
}

export function CardsTab({
  month,
  cards,
  categories,
  installmentGroups,
  onRefresh,
}: CardsTabProps) {
  const [selectedCardId, setSelectedCardId] = useState<number | null>(cards[0]?.id ?? null);
  const [invoice, setInvoice] = useState<CardInvoiceResponse | null>(null);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [instModalOpen, setInstModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form cartão
  const [cardName, setCardName] = useState('');
  const [closingDay, setClosingDay] = useState('10');
  const [dueDay, setDueDay] = useState('17');
  const [limitInput, setLimitInput] = useState('');
  const [cardColor, setCardColor] = useState('#8b5cf6');

  // Form compra parcelada
  const [instDesc, setInstDesc] = useState('');
  const [instAmount, setInstAmount] = useState('');
  const [instCount, setInstCount] = useState('3');
  const [instDate, setInstDate] = useState(todayDateKey);
  const [instCardId, setInstCardId] = useState<string>('');
  const [instCatId, setInstCatId] = useState<string>('');
  const [instFirstMonth, setInstFirstMonth] = useState('');

  useEffect(() => {
    if (cards.length === 0) {
      setSelectedCardId(null);
      setInvoice(null);
      return;
    }
    if (!selectedCardId || !cards.some((c) => c.id === selectedCardId)) {
      setSelectedCardId(cards[0].id);
    }
  }, [cards, selectedCardId]);

  useEffect(() => {
    if (!selectedCardId) {
      setInvoice(null);
      return;
    }
    let cancelled = false;
    fetchCardInvoice(selectedCardId, month)
      .then((data) => {
        if (!cancelled) setInvoice(data);
      })
      .catch(() => {
        if (!cancelled) setInvoice(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCardId, month, cards, installmentGroups]);

  async function handleCreateCard(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const limitCents = limitInput.trim() ? parseBrlInputToCents(limitInput) : null;
      if (limitInput.trim() && (!limitCents || limitCents <= 0)) {
        setError('Informe um limite válido ou deixe em branco.');
        return;
      }
      await createCreditCard({
        name: cardName.trim(),
        closingDay: Number(closingDay),
        dueDay: Number(dueDay),
        limitCents,
        color: cardColor,
      });
      setCardModalOpen(false);
      setCardName('');
      setLimitInput('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar cartão.');
    }
  }

  async function handleCreateInstallment(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const totalAmountCents = parseBrlInputToCents(instAmount);
    if (!totalAmountCents || totalAmountCents <= 0) {
      setError('Informe um valor total válido.');
      return;
    }

    try {
      await createInstallmentPurchase({
        description: instDesc.trim(),
        totalAmountCents,
        installmentCount: Number(instCount),
        purchaseDate: instDate,
        creditCardId: instCardId ? Number(instCardId) : null,
        categoryId: instCatId ? Number(instCatId) : null,
        firstCompetenceMonth: instFirstMonth.trim() || undefined,
      });
      setInstModalOpen(false);
      setInstDesc('');
      setInstAmount('');
      setInstFirstMonth('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao lançar compra parcelada.');
    }
  }

  async function handlePayInvoice() {
    if (!selectedCardId) return;
    setError(null);
    try {
      await payCardInvoice(selectedCardId, month);
      const updated = await fetchCardInvoice(selectedCardId, month);
      setInvoice(updated);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao pagar fatura.');
    }
  }

  const selectedCard = cards.find((c) => c.id === selectedCardId) ?? null;
  const instCardObj = instCardId ? cards.find((c) => c.id === Number(instCardId)) : null;
  const suggestedFirstMonth = previewInvoiceMonth(instDate, instCardObj?.closingDay ?? null);

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Cartões &amp; Parcelas</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Fatura calculada pelo dia de fechamento, com ajuste manual opcional.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setInstCardId(selectedCardId ? String(selectedCardId) : '');
              setInstFirstMonth('');
              setInstModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Compra parcelada
          </button>
          <button
            type="button"
            onClick={() => setCardModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Novo cartão
          </button>
        </div>
      </div>

      {cards.length === 0 ? (
        <EmptyState
          title="Nenhum cartão cadastrado"
          description="Cadastre seus cartões informando fechamento e vencimento para organizar suas faturas."
          action={
            <button
              type="button"
              onClick={() => setCardModalOpen(true)}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Cadastrar primeiro cartão
            </button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {cards.map((card) => {
              const active = card.id === selectedCardId;
              return (
                <div
                  key={card.id}
                  onClick={() => setSelectedCardId(card.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
                    active
                      ? 'border-emerald-500 bg-white shadow-xs dark:bg-slate-900'
                      : 'border-slate-200 bg-white/70 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: card.color }}
                      >
                        <CardIcon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{card.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Fecha dia {card.closingDay} • Vence dia {card.dueDay}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteCreditCard(card.id).then(onRefresh);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      aria-label="Excluir cartão"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {card.limitCents && (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Limite: {formatCents(card.limitCents)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            {selectedCard && invoice ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-semibold">
                      Fatura {selectedCard.name} —{' '}
                      <span className="capitalize">{formatMonthLabel(month)}</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Pago: {formatCents(invoice.paidCents)} • Pendente:{' '}
                      {formatCents(invoice.pendingCents)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xl font-semibold text-rose-600 dark:text-rose-400">
                      {formatCents(invoice.totalCents)}
                    </span>
                    {invoice.pendingCents > 0 && (
                      <button
                        type="button"
                        onClick={() => void handlePayInvoice()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Pagar fatura
                      </button>
                    )}
                  </div>
                </div>

                {selectedCard.limitCents && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Uso do limite na fatura</span>
                      <span>
                        {Math.min(100, Math.round((invoice.totalCents / selectedCard.limitCents) * 100))}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.round((invoice.totalCents / selectedCard.limitCents) * 100))}%`,
                          backgroundColor: selectedCard.color,
                        }}
                      />
                    </div>
                  </div>
                )}

                {invoice.items.length === 0 ? (
                  <EmptyState
                    title="Fatura zerada neste mês"
                    description="Nenhum lançamento alocado para esta competência."
                  />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {invoice.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                        <div>
                          <p className="font-medium">
                            {item.description}
                            {item.installmentNumber && item.installmentCount
                              ? ` (${item.installmentNumber}/${item.installmentCount})`
                              : ''}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Compra em {formatDateBr(item.transactionDate)} •{' '}
                            {item.status === 'paid' ? 'Pago' : 'Pendente'}
                          </p>
                        </div>
                        <span className="font-semibold">{formatCents(item.amountCents)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Carregando fatura...</p>
            )}
          </div>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold">Compras Parceladas Cadastradas</h3>
        {installmentGroups.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Nenhuma compra parcelada cadastrada ainda.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {installmentGroups.map((group) => {
              const card = group.creditCardId ? cards.find((c) => c.id === group.creditCardId) : null;
              return (
                <div key={group.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <p className="font-medium">
                      {group.description} ({group.installmentCount}x)
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Compra em {formatDateBr(group.purchaseDate)} • 1ª fatura: {group.firstCompetenceMonth}
                      {card ? ` • ${card.name}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">{formatCents(group.totalAmountCents)}</span>
                    <button
                      type="button"
                      onClick={() => void deleteInstallmentGroup(group.id).then(onRefresh)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      aria-label="Excluir parcelamento"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Modal open={cardModalOpen} onClose={() => setCardModalOpen(false)} title="Novo cartão">
        <form onSubmit={(e) => void handleCreateCard(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Nome do cartão</label>
            <input
              type="text"
              required
              value={cardName}
              onChange={(e) => setCardName(e.target.value)}
              placeholder="Ex: Nubank, Itaú..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Dia de fechamento</label>
              <input
                type="number"
                min={1}
                max={31}
                required
                value={closingDay}
                onChange={(e) => setClosingDay(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Dia de vencimento</label>
              <input
                type="number"
                min={1}
                max={31}
                required
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Limite (R$, opcional)</label>
              <input
                type="text"
                inputMode="decimal"
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                placeholder="5000,00"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Cor</label>
              <input
                type="color"
                value={cardColor}
                onChange={(e) => setCardColor(e.target.value)}
                className="h-9 w-full cursor-pointer rounded-xl border border-slate-200 bg-transparent dark:border-slate-700"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCardModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Salvar cartão
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={instModalOpen}
        onClose={() => setInstModalOpen(false)}
        title="Nova compra parcelada"
      >
        <form onSubmit={(e) => void handleCreateInstallment(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Descrição</label>
            <input
              type="text"
              required
              value={instDesc}
              onChange={(e) => setInstDesc(e.target.value)}
              placeholder="Ex: Geladeira, Passagem..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Valor total (R$)</label>
              <input
                type="text"
                required
                inputMode="decimal"
                value={instAmount}
                onChange={(e) => setInstAmount(e.target.value)}
                placeholder="1200,00"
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
                value={instCount}
                onChange={(e) => setInstCount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Cartão (opcional)</label>
              <select
                value={instCardId}
                onChange={(e) => setInstCardId(e.target.value)}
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
                value={instCatId}
                onChange={(e) => setInstCatId(e.target.value)}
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Data da compra</label>
              <input
                type="date"
                required
                value={instDate}
                onChange={(e) => setInstDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                1ª competência (auto: {suggestedFirstMonth})
              </label>
              <input
                type="month"
                value={instFirstMonth}
                onChange={(e) => setInstFirstMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setInstModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Gerar parcelas
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
