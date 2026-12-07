import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-[var(--m-radius-card)] border border-dashed px-6 py-10 text-center"
      style={{
        borderColor: 'var(--m-border-strong)',
        backgroundColor: 'var(--m-surface-card)',
      }}
    >
      {Icon && (
        <div
          className="mb-3 flex h-12 w-12 items-center justify-center rounded-full"
          style={{
            backgroundColor: 'var(--m-primary-container)',
            color: 'var(--m-primary)',
          }}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <p className="font-brand text-sm font-semibold text-[var(--m-text-primary)]">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-[var(--m-text-secondary)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
