'use client';

import { clsx } from 'clsx';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from './button';

export type OverlayProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children?: ReactNode;
  /** Dark green surface, for the admin menu. */
  brand?: boolean;
};

const layouts = {
  dialog: {
    wrapper: 'items-center justify-center p-4',
    panel: 'w-full max-w-sm rounded-sheet',
    hidden: { opacity: 0, scale: 0.96 },
    shown: { opacity: 1, scale: 1 },
  },
  sheet: {
    wrapper: 'items-end justify-center',
    panel: 'w-full max-w-[430px] rounded-t-sheet',
    hidden: { y: '100%' },
    shown: { y: 0 },
  },
  drawer: {
    wrapper: 'items-stretch justify-start',
    panel: 'w-72 max-w-[85vw]',
    hidden: { x: '-100%' },
    shown: { x: 0 },
  },
};

/** The native dialog gives focus trapping and Escape; Motion animates its contents. */
function Overlay({ open, onClose, title, children, brand, kind }: OverlayProps & { kind: keyof typeof layouts }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [mounted, setMounted] = useState(open);
  const layout = layouts[kind];

  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const dialog = ref.current;
    if (mounted && dialog && !dialog.open) dialog.showModal();
  }, [mounted]);

  if (!mounted) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-text backdrop:bg-transparent"
    >
      <AnimatePresence
        onExitComplete={() => {
          ref.current?.close();
          setMounted(false);
        }}
      >
        {open && (
          <motion.div key="layer" className={clsx('flex h-full', layout.wrapper)}>
            <motion.div
              aria-hidden
              onClick={onClose}
              className="absolute inset-0 bg-text/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            />
            <motion.div
              className={clsx(
                'relative flex max-h-full flex-col gap-4 overflow-y-auto p-4 shadow-layer',
                brand ? 'bg-primary text-surface [&_button]:outline-surface' : 'bg-surface',
                layout.panel,
              )}
              initial={layout.hidden}
              animate={layout.shown}
              exit={{ ...layout.hidden, transition: { duration: 0.15 } }}
              transition={{ duration: 0.25 }}
            >
              <div className="flex items-start justify-between gap-3">
                <h2 id={titleId} className="text-xl font-bold">
                  {title}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup"
                  className="-mt-2 -mr-2 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <X aria-hidden className="size-6" />
                </button>
              </div>
              {children}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}

export function Dialog(props: OverlayProps) {
  return <Overlay kind="dialog" {...props} />;
}

export function Sheet(props: OverlayProps) {
  return <Overlay kind="sheet" {...props} />;
}

export function Drawer(props: OverlayProps) {
  return <Overlay kind="drawer" {...props} />;
}

export function ConfirmDialog({
  onConfirm,
  confirmLabel,
  danger = false,
  loading = false,
  ...props
}: OverlayProps & { onConfirm: () => void; confirmLabel: string; danger?: boolean; loading?: boolean }) {
  return (
    <Dialog {...props}>
      {props.children}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={props.onClose} disabled={loading}>
          Batal
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
