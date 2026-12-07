import { CalendarRange, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { currentMonthKey, formatMonthLabel } from '../lib/format';

interface MonthPickerFieldProps {
  label?: string;
  value: string;
  onChange: (monthKey: string) => void;
  placeholder?: string;
  clearable?: boolean;
  className?: string;
}

const SHORT_MONTHS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function extractYear(monthKey: string): number {
  const y = Number(monthKey.split('-')[0]);
  return y || Number(currentMonthKey().slice(0, 4));
}

export function MonthPickerField({
  label,
  value,
  onChange,
  placeholder = 'Selecionar mês',
  clearable = false,
  className = '',
}: MonthPickerFieldProps) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => extractYear(value));
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 272,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value) {
      setViewYear(extractYear(value));
    }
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
      const popWidth = Math.min(280, window.innerWidth - 24);
      const popHeight = 256;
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

  const currentMonth = currentMonthKey();

  return (
    <div className={className}>
      {label && (
        <label className="mb-1 block text-xs font-medium text-[var(--m-text-secondary)]">
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        <button
          ref={triggerRef}
          type="button"
          onClick={toggleOpen}
          aria-expanded={open}
          className={`m-input flex cursor-pointer items-center justify-between gap-2 text-left ${
            clearable && value ? 'pr-9' : ''
          }`}
        >
          <span
            className={`truncate capitalize ${
              value ? 'text-[var(--m-text-primary)]' : 'text-[var(--m-text-muted)]'
            }`}
          >
            {value ? formatMonthLabel(value) : placeholder}
          </span>
          <CalendarRange
            className="h-4 w-4 shrink-0 text-[var(--m-primary)]"
            aria-hidden="true"
          />
        </button>

        {clearable && value && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            aria-label="Limpar mês"
            className="absolute right-9 flex h-7 w-7 items-center justify-center rounded-full text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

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
              onClick={() => setViewYear((y) => y - 1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
              aria-label="Ano anterior"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="font-brand text-sm font-semibold tabular-nums">{viewYear}</span>

            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--m-text-secondary)] hover:bg-[var(--m-surface-card-hover)]"
              aria-label="Próximo ano"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {SHORT_MONTHS.map((name, idx) => {
              const key = `${String(viewYear).padStart(4, '0')}-${String(idx + 1).padStart(2, '0')}`;
              const isSelected = key === value;
              const isCurrent = key === currentMonth;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onChange(key);
                    setOpen(false);
                  }}
                  className="flex h-9 items-center justify-center rounded-xl text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--m-primary)' : 'transparent',
                    color: isSelected ? 'var(--m-on-primary)' : 'var(--m-text-primary)',
                    border:
                      isCurrent && !isSelected
                        ? '1px solid var(--m-primary)'
                        : '1px solid transparent',
                  }}
                >
                  {name}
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
                onChange(currentMonth);
                setOpen(false);
              }}
              className="text-xs font-semibold text-[var(--m-primary)] hover:underline"
            >
              Mês atual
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
