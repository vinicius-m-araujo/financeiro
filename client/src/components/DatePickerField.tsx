import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatDateBr, todayDateKey } from '../lib/format';

interface DatePickerFieldProps {
  label?: string;
  value: string;
  onChange: (dateKey: string) => void;
  className?: string;
}

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function parseDateParts(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (y && m && d) return { year: y, month: m, day: d };
  const today = todayDateKey().split('-').map(Number);
  return { year: today[0], month: today[1], day: today[2] };
}

function getCalendarCells(year: number, month: number): Array<number | null> {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<number | null> = Array.from({ length: firstWeekday }, () => null);
  for (let d = 1; d <= totalDays; d += 1) {
    cells.push(d);
  }
  return cells;
}

export function DatePickerField({ label, value, onChange, className = '' }: DatePickerFieldProps) {
  const initial = parseDateParts(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 288,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parts = parseDateParts(value);
    setViewYear(parts.year);
    setViewMonth(parts.month);
  }, [value]);

  useEffect(() => {
    if (!open) return;

    function handleOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  function toggleOpen() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const popWidth = Math.min(304, window.innerWidth - 24);
      const popHeight = 328;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow >= popHeight || spaceBelow >= rect.top
          ? Math.min(rect.bottom + 6, window.innerHeight - popHeight - 8)
          : Math.max(8, rect.top - popHeight - 6);
      const left = Math.min(Math.max(12, rect.left), window.innerWidth - popWidth - 12);
      setCoords({ top, left, width: popWidth });
    }
    setOpen(true);
  }

  function shiftViewMonth(delta: number) {
    const total = viewYear * 12 + (viewMonth - 1) + delta;
    setViewYear(Math.floor(total / 12));
    setViewMonth((total % 12) + 1);
  }

  function selectDay(day: number) {
    const next = `${String(viewYear).padStart(4, '0')}-${String(viewMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    onChange(next);
    setOpen(false);
  }

  const today = todayDateKey();
  const cells = getCalendarCells(viewYear, viewMonth);

  return (
    <div className={className}>
      {label && (
        <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        className="m-input flex cursor-pointer items-center justify-between gap-2 text-left"
      >
        <span className="tabular-nums">{formatDateBr(value)}</span>
        <Calendar className="h-4 w-4 shrink-0 text-[var(--m-primary)]" aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={popoverRef}
          className="fixed z-[70] rounded-2xl border p-3.5 shadow-xl"
          style={{
            top: coords.top,
            left: coords.left,
            width: coords.width,
            backgroundColor: 'var(--m-surface-raised)',
            borderColor: 'var(--m-border-strong)',
            color: 'var(--m-text-primary)',
          }}
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftViewMonth(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="font-brand text-sm font-semibold">
              {MONTH_NAMES[viewMonth - 1]} {viewYear}
            </span>

            <button
              type="button"
              onClick={() => shiftViewMonth(1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-[var(--m-text-secondary)]">
            {WEEKDAYS.map((w, idx) => (
              <span key={idx} className="py-1">
                {w}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, index) => {
              if (day === null) {
                return <span key={`empty-${index}`} className="h-9" />;
              }

              const key = `${String(viewYear).padStart(4, '0')}-${String(viewMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isSelected = key === value;
              const isToday = key === today;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectDay(day)}
                  className="flex h-9 w-full items-center justify-center rounded-xl text-xs font-medium tabular-nums transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--m-primary)' : 'transparent',
                    color: isSelected ? 'var(--m-on-primary)' : 'var(--m-text-primary)',
                    border:
                      isToday && !isSelected
                        ? '1px solid var(--m-primary)'
                        : '1px solid transparent',
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div
            className="mt-3 flex items-center justify-between border-t pt-2.5"
            style={{ borderColor: 'var(--m-border)' }}
          >
            <button
              type="button"
              onClick={() => {
                onChange(today);
                setOpen(false);
              }}
              className="text-xs font-semibold text-[var(--m-primary)] hover:underline"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-[var(--m-text-secondary)] hover:underline"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
