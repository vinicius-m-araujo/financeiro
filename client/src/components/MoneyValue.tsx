import { formatSignedCents } from '../lib/format';

interface MoneyValueProps {
  cents: number;
  signed?: boolean;
  forcePositiveSign?: boolean;
  hidden?: boolean;
  className?: string;
}

export function MoneyValue({
  cents,
  signed = false,
  forcePositiveSign = false,
  hidden = false,
  className = '',
}: MoneyValueProps) {
  if (hidden) {
    return <span className={`tabular-nums tracking-wider ${className}`}>••••••</span>;
  }
  return (
    <span className={`tabular-nums ${className}`}>
      {formatSignedCents(cents, { signed, forcePositiveSign })}
    </span>
  );
}
