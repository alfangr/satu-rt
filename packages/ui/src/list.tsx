'use client';

import { clsx } from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';

/** Wrap rows in ListItem. A removed row slides out to the right. */
export function List({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-line border-y border-line empty:hidden">
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </ul>
  );
}

export function ListItem({
  title,
  description,
  trailing,
  onClick,
}: {
  title: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
}) {
  const Row = onClick ? 'button' : 'div';
  return (
    <motion.li layout="position" exit={{ opacity: 0, x: 48 }}>
      <Row
        {...(onClick ? { type: 'button' as const, onClick } : {})}
        className={clsx(
          'flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left',
          onClick && 'cursor-pointer focus-visible:outline-2 focus-visible:outline-primary active:bg-line',
        )}
      >
        <span className="min-w-0">
          <span className="block font-semibold break-words">{title}</span>
          {description && <span className="block text-muted">{description}</span>}
        </span>
        {trailing && <span className="shrink-0 text-right">{trailing}</span>}
      </Row>
    </motion.li>
  );
}
