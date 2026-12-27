const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatCents(cents: number): string {
  return brlFormatter.format(cents / 100);
}

export function centsToInputValue(cents: number): string {
  const safeCents = Math.max(0, Math.round(cents));
  const whole = Math.floor(safeCents / 100);
  const frac = String(safeCents % 100).padStart(2, '0');
  const formattedWhole = whole.toLocaleString('pt-BR');
  return `${formattedWhole},${frac}`;
}

export function formatBrlCurrencyInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  const clamped = digits.slice(0, 15);
  return centsToInputValue(Number(clamped));
}

export function parseBrlInputToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized =
      cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.replace(/,/g, '');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [whole, frac = ''] = normalized.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

export function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatShortMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'short',
    year: '2-digit',
  }).format(date);
}

export function formatDateBr(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  if (!year || !month || !day) return dateKey;
  return `${day}/${month}/${year}`;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const totalMonths = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`;
}

export function currentMonthKey(): string {
  return todayDateKey().slice(0, 7);
}

export function todayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function previewInvoiceMonth(purchaseDate: string, closingDay: number | null): string {
  const monthKey = purchaseDate.slice(0, 7);
  if (!closingDay) return monthKey;
  const day = Number(purchaseDate.slice(8, 10));
  if (!day) return monthKey;
  return day < closingDay ? monthKey : shiftMonth(monthKey, 1);
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function formatSignedCents(
  cents: number,
  options?: { signed?: boolean; forcePositiveSign?: boolean },
): string {
  const absFormatted = formatCents(Math.abs(cents));
  if (!options?.signed) {
    return cents < 0 ? `− ${absFormatted}` : absFormatted;
  }
  if (cents < 0) return `− ${absFormatted}`;
  if (cents > 0 || options.forcePositiveSign) return `+ ${absFormatted}`;
  return absFormatted;
}
