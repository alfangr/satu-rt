'use client';

import { formatRupiah } from '@satu-rt/shared';
import { clsx } from 'clsx';
import { AnimatePresence, motion } from 'motion/react';

/** With `animated`, a new amount slides in. Only transform and opacity change. */
export function Money({
  amount,
  animated = false,
  className,
}: {
  amount: number;
  animated?: boolean;
  className?: string;
}) {
  const text = formatRupiah(amount);
  if (!animated) return <span className={clsx('tabular-nums', className)}>{text}</span>;
  return (
    <span className={clsx('inline-block tabular-nums', className)} aria-live="polite">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={amount}
          className="inline-block"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
