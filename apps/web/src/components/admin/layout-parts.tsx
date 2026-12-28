import { clsx } from 'clsx';
import { CircleAlert, CircleCheck, Clock, Minus } from 'lucide-react';
import type { ReactNode } from 'react';

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold">{title}</h1>
        {description && <p className="max-w-prose text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** A white sheet that groups related content. Never nested. */
export function Panel({ title, aside, className, children }: { title?: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={clsx('flex min-w-0 flex-col gap-3 rounded-sheet border border-line bg-surface p-4 lg:p-5 [&>ul:last-child]:border-b-0', className)}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 className="text-xl font-bold">{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export const marks = {
  PAID: { label: 'Lunas', Icon: CircleCheck, className: 'bg-paid-bg text-paid' },
  PENDING: { label: 'Menunggu', Icon: Clock, className: 'bg-pending-bg text-pending' },
  OVERDUE: { label: 'Menunggak', Icon: CircleAlert, className: 'bg-overdue-bg text-overdue' },
  UNPAID: { label: 'Belum dibayar', Icon: Minus, className: 'border border-control text-muted' },
};

export function Legend() {
  return (
    <ul aria-label="Keterangan" className="flex flex-wrap gap-x-4 gap-y-2">
      {Object.values(marks).map(({ label, Icon, className }) => (
        <li key={label} className="flex items-center gap-2">
          <span className={clsx('inline-flex size-6 items-center justify-center rounded-control', className)}>
            <Icon aria-hidden className="size-4" />
          </span>
          {label}
        </li>
      ))}
    </ul>
  );
}
