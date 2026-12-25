import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CreditCard as CreditCardIcon,
  Pencil,
  Plus,
  ReceiptText,
  Repeat,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  Account,
  Category,
  CreditCard,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { MoneyValue } from '../../components/MoneyValue';
import { formatDateBr, formatMonthLabel } from '../../lib/format';

interface TransactionsTabProps {
  month: string;
  isPrivate: boolean;
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  cards: CreditCard[];
  onNew: () => void;
  onNewRecurring: () => void;
  onEdit: (tx: Transaction) => void;
  onToggleStatus: (tx: Transaction) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export function TransactionsTab({
  month,
  isPrivate,
  transactions,
  categories,
  accounts,
  cards,
  onNew,
  onNewRecurring,
  onEdit,
  onToggleStatus,
  onDelete,
}: TransactionsTabProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [cardFilter, setCardFilter] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const cardMap = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && String(tx.categoryId ?? '') !== categoryFilter) return false;
      if (cardFilter === 'cards' && tx.creditCardId === null) return false;
      if (cardFilter === 'no-card' && tx.creditCardId !== null) return false;
      if (
        cardFilter !== 'all' &&
        cardFilter !== 'cards' &&
        cardFilter !== 'no-card' &&
        String(tx.creditCardId ?? '') !== cardFilter
      ) {
        return false;
      }
      if (query && !tx.description.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [transactions, search, typeFilter, statusFilter, categoryFilter, cardFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--m-primary)]">
            Movimentações
          </p>
          <h1 className="font-brand mt-0.5 text-2xl font-bold tracking-tight">
            Extrato · <span className="capitalize">{formatMonthLabel(month)}</span>
          </h1>
          <p className="mt-0.5 text-sm text-[var(--m-text-secondary)]">
            {filtered.length} de {transactions.length} lançamento(s)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onNewRecurring} className="m-btn-secondary">
            <Repeat className="h-4 w-4" aria-hidden="true" />
            Gasto recorrente
          </button>
          <button type="button" onClick={onNew} className="m-btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo lançamento
          </button>
        </div>
      </header>

      <div className="m-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[var(--m-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar descrição..."
            className="m-input pl-10"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
          className="m-input"
        >
          <option value="all">Todos os tipos</option>
          <option value="income">Entradas</option>
          <option value="expense">Saídas</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | TransactionStatus)}
          className="m-input"
        >
          <option value="all">Todos os status</option>
          <option value="paid">Pago / Recebido</option>
          <option value="pending">Pendente</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="m-input"
        >
          <option value="all">Todas as categorias</option>
          {categories.map((cat) => (
            <option key={cat.id} value={String(cat.id)}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          value={cardFilter}
          onChange={(e) => setCardFilter(e.target.value)}
          className="m-input"
        >
          <option value="all">Todos os meios</option>
          <option value="cards">Só cartões</option>
          <option value="no-card">Sem cartão</option>
          {cards.map((card) => (
            <option key={card.id} value={String(card.id)}>
              Cartão: {card.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="Nenhum lançamento encontrado"
          description="Adicione uma entrada/despesa ou ajuste os filtros selecionados."
          action={
            <button type="button" onClick={onNew} className="m-btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Adicionar lançamento
            </button>
          }
        />
      ) : (
        <div className="m-card overflow-hidden">
          <ul className="divide-y" style={{ borderColor: 'var(--m-border)' }}>
            {filtered.map((tx) => {
              const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
              const acc = tx.accountId ? accountMap.get(tx.accountId) : undefined;
              const card = tx.creditCardId ? cardMap.get(tx.creditCardId) : undefined;

              return (
                <li
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--m-surface-card-hover)] sm:px-5"
                  style={{ borderColor: 'var(--m-border)' }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--m-surface-subtle)',
                        color:
                          tx.type === 'income' ? 'var(--app-income)' : 'var(--app-expense)',
                      }}
                      aria-hidden="true"
                    >
                      {tx.type === 'income' ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : card ? (
                        <CreditCardIcon className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">{tx.description}</span>
                        {tx.installmentNumber && tx.installmentCount && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: 'var(--m-primary-container)',
                              color: 'var(--m-primary)',
                            }}
                          >
                            {tx.installmentNumber}/{tx.installmentCount}
                          </span>
                        )}
                        {(tx.recurringRuleId !== null || tx.source === 'recurring') && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--m-surface-subtle)',
                              color: 'var(--m-primary)',
                            }}
                          >
                            <Repeat className="h-2.5 w-2.5" aria-hidden="true" />
                            Recorrente
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--m-text-secondary)]">
                        {formatDateBr(tx.transactionDate)}
                        {cat ? ` · ${cat.name}` : ''}
                        {acc ? ` · ${acc.name}` : ''}
                        {card ? ` · ${card.name}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void onToggleStatus(tx)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-full px-2.5 text-xs font-semibold"
                      style={{
                        backgroundColor:
                          tx.status === 'paid'
                            ? 'var(--m-primary-container)'
                            : 'var(--m-surface-card-hover)',
                        color:
                          tx.status === 'paid' ? 'var(--app-income)' : 'var(--app-pending)',
                      }}
                      title="Alternar status pago/pendente"
                    >
                      {tx.status === 'paid' ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {tx.type === 'income' ? 'Recebido' : 'Pago'}
                        </>
                      ) : (
                        <>
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          Pendente
                        </>
                      )}
                    </button>

                    <span
                      className={`min-w-24 text-right text-sm font-semibold ${
                        tx.type === 'income'
                          ? 'text-[var(--app-income)]'
                          : 'text-[var(--app-expense)]'
                      }`}
                    >
                      <MoneyValue
                        cents={tx.type === 'income' ? tx.amountCents : -tx.amountCents}
                        signed
                        hidden={isPrivate}
                      />
                    </span>

                    <button
                      type="button"
                      onClick={() => onEdit(tx)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-subtle)]"
                      aria-label="Editar lançamento"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>

                    {confirmDeleteId === tx.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          void onDelete(tx.id);
                        }}
                        className="rounded-full px-3 py-1.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: 'var(--app-expense)' }}
                      >
                        Confirmar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(tx.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:text-[var(--app-expense)]"
                        aria-label="Excluir lançamento"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
