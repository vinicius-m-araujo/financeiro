import { CheckCircle2, CreditCard as CardIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  createCreditCard,
  deleteCreditCard,
  fetchCardInvoice,
  payCardInvoice,
  updateCreditCard,
  type CardInvoiceResponse,
} from '../../api/credit-cards';
import {
  createInstallmentPurchase,
  deleteInstallmentGroup,
  type InstallmentGroup,
} from '../../api/installments';
import type { Category, CategoryType, CreditCard } from '../../api/types';
import { CategorySelectWithCreate } from '../../components/CategorySelectWithCreate';
import { DatePickerField } from '../../components/DatePickerField';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { MoneyValue } from '../../components/MoneyValue';
import { MonthPickerField } from '../../components/MonthPickerField';
import {
  formatDateBr,
  formatMonthLabel,
  parseBrlInputToCents,
  previewInvoiceMonth,
  todayDateKey,
} from '../../lib/format';

interface CardsTabProps {
  month: string;
  isPrivate: boolean;
  cards: CreditCard[];
  categories: Category[];
  installmentGroups: InstallmentGroup[];
  onRefresh: () => Promise<void>;
  onCreateCategory: (payload: {
    name: string;
    type: CategoryType;
    color: string;
  }) => Promise<Category>;
}

export function CardsTab({
  month,
  isPrivate,
  cards,
  categories,
  installmentGroups,
  onRefresh,
  onCreateCategory,
}: CardsTabProps) {
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invoice, setInvoice] = useState<CardInvoiceResponse | null>(null);
  const [invoiceTotals, setInvoiceTotals] = useState<Record<number, number>>({});
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCardId, setEditingCardId] = useState<number | null>(null);
  const [instModalOpen, setInstModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cardName, setCardName] = useState('');
  const [closingDay, setClosingDay] = useState('10');
  const [dueDay, setDueDay] = useState('17');
  const [limitInput, setLimitInput] = useState('');
  const [cardColor, setCardColor] = useState('#15803d');

  // Form compra parcelada
  const [instDesc, setInstDesc] = useState('');
  const [instAmount, setInstAmount] = useState('');
  const [instCount, setInstCount] = useState('3');
  const [instPaidCount, setInstPaidCount] = useState('0');
  const [instDate, setInstDate] = useState(todayDateKey);
  const [instCardId, setInstCardId] = useState<string>('');
  const [instCatId, setInstCatId] = useState<string>('');
  const [instFirstMonth, setInstFirstMonth] = useState('');

  useEffect(() => {
    if (cards.length === 0) {
      setSelectedCardId(null);
      setInvoiceModalOpen(false);
      setInvoice(null);
      setInvoiceTotals({});
      return;
    }
    if (selectedCardId && !cards.some((c) => c.id === selectedCardId)) {
      setSelectedCardId(null);
      setInvoiceModalOpen(false);
      setInvoice(null);
    }
    let cancelled = false;
    Promise.all(
      cards.map(async (card) => {
        try {
          const data = await fetchCardInvoice(card.id, month);
          return [card.id, data.totalCents] as const;
        } catch {
          return [card.id, 0] as const;
        }
      }),
    ).then((entries) => {
      if (!cancelled) {
        setInvoiceTotals(Object.fromEntries(entries));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cards, month, installmentGroups, selectedCardId]);

  useEffect(() => {
    if (!selectedCardId || !invoiceModalOpen) {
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
  }, [selectedCardId, invoiceModalOpen, month, cards, installmentGroups]);

  function openCreateCardModal() {
    setError(null);
    setEditingCardId(null);
    setCardName('');
    setClosingDay('10');
    setDueDay('17');
    setLimitInput('');
    setCardColor('#15803d');
    setCardModalOpen(true);
  }

  function openEditCardModal(card: CreditCard) {
    setError(null);
    setEditingCardId(card.id);
    setCardName(card.name);
    setClosingDay(String(card.closingDay));
    setDueDay(String(card.dueDay));
    setLimitInput(
      card.limitCents !== null
        ? (card.limitCents / 100).toFixed(2).replace('.', ',')
        : '',
    );
    setCardColor(card.color);
    setCardModalOpen(true);
  }

  async function handleSaveCard(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const limitCents = limitInput.trim() ? parseBrlInputToCents(limitInput) : null;
      if (limitInput.trim() && (!limitCents || limitCents <= 0)) {
        setError('Informe um limite válido ou deixe em branco.');
        return;
      }
      const payload = {
        name: cardName.trim(),
        closingDay: Number(closingDay),
        dueDay: Number(dueDay),
        limitCents,
        color: cardColor,
      };
      if (editingCardId !== null) {
        await updateCreditCard(editingCardId, payload);
      } else {
        await createCreditCard(payload);
      }
      setCardModalOpen(false);
      setEditingCardId(null);
      setCardName('');
      setLimitInput('');
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : editingCardId !== null
            ? 'Erro ao atualizar cartão.'
            : 'Erro ao criar cartão.',
      );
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
        paidInstallmentsCount: Math.max(0, Number(instPaidCount) || 0),
        purchaseDate: instDate,
        creditCardId: instCardId ? Number(instCardId) : null,
        categoryId: instCatId ? Number(instCatId) : null,
        firstCompetenceMonth: instFirstMonth.trim() || undefined,
      });
      setInstModalOpen(false);
      setInstDesc('');
      setInstAmount('');
      setInstPaidCount('0');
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
            Crédito &amp; Faturas
          </p>
          <h1 className="font-brand mt-0.5 text-2xl font-bold tracking-tight">
            Cartões &amp; Parcelas
          </h1>
          <p className="mt-0.5 text-sm text-[var(--m-text-secondary)]">
            Alocação automática pelo dia de fechamento, com ajuste manual de competência.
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
            className="m-btn-secondary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Compra parcelada
          </button>
          <button type="button" onClick={openCreateCardModal} className="m-btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo cartão
          </button>
        </div>
      </header>

      {cards.length === 0 ? (
        <EmptyState
          icon={CardIcon}
          title="Nenhum cartão cadastrado"
          description="Cadastre seus cartões com dia de fechamento e vencimento para acompanhar as faturas mensais."
          action={
            <button type="button" onClick={openCreateCardModal} className="m-btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Cadastrar primeiro cartão
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => {
            const totalCents = invoiceTotals[card.id] ?? 0;
            const usagePct = card.limitCents
              ? Math.min(100, Math.round((totalCents / card.limitCents) * 100))
              : null;
            return (
              <div
                key={card.id}
                onClick={() => {
                  setSelectedCardId(card.id);
                  setInvoiceModalOpen(true);
                }}
                className="m-card cursor-pointer p-4 transition-all hover:border-[var(--m-border-focus)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: card.color }}
                    >
                      <CardIcon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-brand text-sm font-semibold">{card.name}</p>
                      <p className="text-xs text-[var(--m-text-secondary)]">
                        Fecha dia {card.closingDay} · Vence dia {card.dueDay}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditCardModal(card);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:text-[var(--m-primary)]"
                      aria-label="Editar cartão"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteCreditCard(card.id).then(onRefresh);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                      aria-label="Excluir cartão"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between gap-2 border-t pt-3" style={{ borderColor: 'var(--m-border)' }}>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[var(--m-text-muted)]">
                      Fatura em {month}
                    </p>
                    <p className="font-brand text-lg font-bold text-[var(--app-expense)]">
                      <MoneyValue cents={-totalCents} signed hidden={isPrivate} />
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[var(--m-primary)]">
                    Ver compras →
                  </span>
                </div>

                {card.limitCents && usagePct !== null && (
                  <div className="mt-3 space-y-1">
                    <div className="flex justify-between text-[11px] text-[var(--m-text-secondary)]">
                      <span>
                        Limite: <MoneyValue cents={card.limitCents} hidden={isPrivate} />
                      </span>
                      <span className="tabular-nums font-medium">{usagePct}%</span>
                    </div>
                    <div
                      className="h-[3px] w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--m-border)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${usagePct}%`,
                          backgroundColor: 'var(--m-primary)',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <section className="m-card p-5 sm:p-6">
        <h3 className="font-brand text-base font-semibold">Compras Parceladas Cadastradas</h3>
        {installmentGroups.length === 0 ? (
          <p className="mt-2 text-xs text-[var(--m-text-secondary)]">
            Nenhuma compra parcelada cadastrada ainda.
          </p>
        ) : (
          <ul className="mt-3 divide-y" style={{ borderColor: 'var(--m-border)' }}>
            {installmentGroups.map((group) => {
              const card = group.creditCardId ? cards.find((c) => c.id === group.creditCardId) : null;
              return (
                <li
                  key={group.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                  style={{ borderColor: 'var(--m-border)' }}
                >
                  <div>
                    <p className="font-medium">
                      {group.description} ({group.installmentCount}x)
                    </p>
                    <p className="text-xs text-[var(--m-text-secondary)]">
                      Compra em {formatDateBr(group.purchaseDate)} · 1ª fatura:{' '}
                      {group.firstCompetenceMonth}
                      {card ? ` · ${card.name}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">
                      <MoneyValue cents={group.totalAmountCents} hidden={isPrivate} />
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteInstallmentGroup(group.id).then(onRefresh)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                      aria-label="Excluir parcelamento"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Modal
        open={invoiceModalOpen && selectedCard !== null}
        onClose={() => setInvoiceModalOpen(false)}
        title={
          selectedCard
            ? `Fatura ${selectedCard.name} · ${formatMonthLabel(month)}`
            : 'Fatura do cartão'
        }
      >
        {selectedCard && invoice ? (
          <div className="space-y-4">
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
              style={{ borderColor: 'var(--m-border)' }}
            >
              <div>
                <p className="text-xs text-[var(--m-text-secondary)]">
                  Pago: <MoneyValue cents={invoice.paidCents} hidden={isPrivate} /> · Pendente:{' '}
                  <MoneyValue cents={invoice.pendingCents} hidden={isPrivate} />
                </p>
                <p className="font-brand mt-1 text-xl font-bold text-[var(--app-expense)]">
                  <MoneyValue cents={-invoice.totalCents} signed hidden={isPrivate} />
                </p>
              </div>
              {invoice.pendingCents > 0 && (
                <button
                  type="button"
                  onClick={() => void handlePayInvoice()}
                  className="m-btn-primary"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Pagar fatura
                </button>
              )}
            </div>

            {selectedCard.limitCents && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[var(--m-text-secondary)]">
                  <span>Uso do limite na fatura</span>
                  <span className="tabular-nums font-medium">
                    {Math.min(100, Math.round((invoice.totalCents / selectedCard.limitCents) * 100))}%
                  </span>
                </div>
                <div
                  className="h-[3px] w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--m-border)' }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((invoice.totalCents / selectedCard.limitCents) * 100))}%`,
                      backgroundColor: 'var(--m-primary)',
                    }}
                  />
                </div>
              </div>
            )}

            {invoice.items.length === 0 ? (
              <p className="py-4 text-center text-sm text-[var(--m-text-secondary)]">
                Nenhuma compra alocada para esta competência.
              </p>
            ) : (
              <ul
                className="max-h-80 divide-y overflow-y-auto pr-1"
                style={{ borderColor: 'var(--m-border)' }}
              >
                {invoice.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between py-3 text-sm"
                    style={{ borderColor: 'var(--m-border)' }}
                  >
                    <div>
                      <p className="font-medium">
                        {item.description}
                        {item.installmentNumber && item.installmentCount
                          ? ` (${item.installmentNumber}/${item.installmentCount})`
                          : ''}
                      </p>
                      <p className="text-xs text-[var(--m-text-secondary)]">
                        Compra em {formatDateBr(item.transactionDate)} ·{' '}
                        {item.status === 'paid' ? 'Pago' : 'Pendente'}
                      </p>
                    </div>
                    <span className="font-semibold text-[var(--app-expense)]">
                      <MoneyValue cents={-item.amountCents} signed hidden={isPrivate} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="m-skeleton h-10 w-1/2" />
            <div className="m-skeleton h-24 w-full" />
          </div>
        )}
      </Modal>

      <Modal
        open={cardModalOpen}
        onClose={() => {
          setCardModalOpen(false);
          setEditingCardId(null);
        }}
        title={editingCardId !== null ? 'Editar cartão' : 'Novo cartão'}
      >
        <form onSubmit={(e) => void handleSaveCard(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Nome do cartão
            </label>
            <input
              type="text"
              required
              value={cardName}
              onChange={(e) => setCardName(e.target.value)}
              placeholder="Ex: Principal, Black..."
              className="m-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Dia de fechamento
              </label>
              <input
                type="number"
                min={1}
                max={31}
                required
                value={closingDay}
                onChange={(e) => setClosingDay(e.target.value)}
                className="m-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Dia de vencimento
              </label>
              <input
                type="number"
                min={1}
                max={31}
                required
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="m-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Limite (R$, opcional)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                placeholder="5000,00"
                className="m-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Cor
              </label>
              <input
                type="color"
                value={cardColor}
                onChange={(e) => setCardColor(e.target.value)}
                className="m-input cursor-pointer p-1"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setCardModalOpen(false);
                setEditingCardId(null);
              }}
              className="m-btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" className="m-btn-primary">
              {editingCardId !== null ? 'Salvar alterações' : 'Salvar cartão'}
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
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Descrição
            </label>
            <input
              type="text"
              required
              value={instDesc}
              onChange={(e) => setInstDesc(e.target.value)}
              placeholder="Ex: Geladeira, Passagem..."
              className="m-input"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-3 sm:col-span-1">
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Valor total (R$)
              </label>
              <input
                type="text"
                required
                inputMode="decimal"
                value={instAmount}
                onChange={(e) => setInstAmount(e.target.value)}
                placeholder="1200,00"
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
                value={instCount}
                onChange={(e) => setInstCount(e.target.value)}
                className="m-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
                Já pagas
              </label>
              <input
                type="number"
                min={0}
                max={Math.max(1, Number(instCount) || 1)}
                value={instPaidCount}
                onChange={(e) => setInstPaidCount(e.target.value)}
                className="m-input tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
              Cartão (opcional)
            </label>
            <select
              value={instCardId}
              onChange={(e) => setInstCardId(e.target.value)}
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
          <CategorySelectWithCreate
            categories={categories}
            value={instCatId}
            onChange={setInstCatId}
            defaultType="expense"
            onCreateCategory={onCreateCategory}
          />
          <div className="grid grid-cols-2 gap-3">
            <DatePickerField
              label="Data da compra"
              value={instDate}
              onChange={setInstDate}
            />
            <MonthPickerField
              label={`1ª fatura (auto: ${suggestedFirstMonth})`}
              value={instFirstMonth}
              onChange={setInstFirstMonth}
              placeholder={`Auto (${suggestedFirstMonth})`}
              clearable
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInstModalOpen(false)} className="m-btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="m-btn-primary">
              Gerar parcelas
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
