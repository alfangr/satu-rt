import { clsx } from 'clsx';
import { CircleAlert, CircleCheck, Clock } from 'lucide-react';

/** UNPAID and OVERDUE are both stored as UNPAID; OVERDUE is derived from the due date. */
export type DisplayStatus = 'PAID' | 'PENDING' | 'OVERDUE' | 'UNPAID';

const statuses = {
  PAID: { label: 'Lunas', Icon: CircleCheck, className: 'bg-paid-bg text-paid' },
  PENDING: { label: 'Menunggu', Icon: Clock, className: 'bg-pending-bg text-pending' },
  OVERDUE: { label: 'Menunggak', Icon: CircleAlert, className: 'bg-overdue-bg text-overdue' },
  UNPAID: { label: 'Belum dibayar', Icon: null, className: 'text-muted' },
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  const { label, Icon, className } = statuses[status];
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full py-0.5 text-base font-semibold whitespace-nowrap',
        Icon && 'px-2',
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="size-4" />}
      {label}
    </span>
  );
}
