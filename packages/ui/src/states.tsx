'use client';

import { clsx } from 'clsx';
import { Check, CircleAlert, Inbox, WifiOff } from 'lucide-react';
import { motion } from 'motion/react';
import { useSyncExternalStore, type ReactNode } from 'react';
import { Button } from './button';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('animate-pulse rounded-control bg-line motion-reduce:animate-none', className)} />;
}

/** Placeholder shaped like a list of rows. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Memuat" className="divide-y divide-line border-y border-line">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex min-h-14 items-center justify-between gap-3 py-3">
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
          </div>
          <Skeleton className="h-5 w-20" />
        </div>
      ))}
    </div>
  );
}

function Message({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 py-6">
      {icon}
      <p className="text-lg font-bold">{title}</p>
      {children}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <Message icon={<Inbox aria-hidden className="size-8 text-muted" />} title={title}>
      <p className="text-muted">{description}</p>
      {action}
    </Message>
  );
}

export function ErrorState({
  title = 'Data gagal dimuat',
  description = 'Periksa koneksi internet, lalu coba lagi.',
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert">
      <Message icon={<CircleAlert aria-hidden className="size-8 text-overdue" />} title={title}>
        <p className="text-muted">{description}</p>
        <Button variant="secondary" onClick={onRetry}>
          Coba lagi
        </Button>
      </Message>
    </div>
  );
}

export function SuccessState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div role="status">
      <Message
        title={title}
        icon={
          <motion.span
            className="inline-flex size-12 items-center justify-center rounded-full bg-paid-bg text-paid"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            <Check aria-hidden className="size-7" />
          </motion.span>
        }
      >
        {children}
      </Message>
    </div>
  );
}

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

export function OfflineBanner() {
  return (
    <p role="status" className="flex items-center gap-2 bg-pending-bg px-4 py-3 text-pending">
      <WifiOff aria-hidden className="size-5 shrink-0" />
      Tidak ada koneksi. Pembayaran dan verifikasi perlu internet.
    </p>
  );
}

export function OfflineNotice() {
  return useOnline() ? null : <OfflineBanner />;
}
