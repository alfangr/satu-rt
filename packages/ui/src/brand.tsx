import { clsx } from 'clsx';

/** A house with a tick: dues of a home, settled. The app icons use the same drawing. */
export function Brand({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={clsx('inline-flex items-center gap-2 text-xl font-bold', className)}>
      <span
        className={clsx(
          'inline-flex size-9 items-center justify-center rounded-control',
          inverted ? 'bg-surface text-primary' : 'bg-primary text-surface',
        )}
      >
        <svg aria-hidden viewBox="96 110 320 290" className="size-6" fill="none" stroke="currentColor" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round">
          <path d="M128 250 256 140l128 110M160 232v140h192V232M208 306l36 36 66-72" />
        </svg>
      </span>
      SatuRT
    </span>
  );
}
