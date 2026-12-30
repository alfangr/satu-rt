import { clsx } from 'clsx';

/** A ring cut by the number one: one RT, one place. The app icons and the receipt use the same drawing. */
export function Brand({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={clsx('inline-flex items-center gap-2 text-xl font-bold tracking-tight', className)}>
      <svg aria-hidden viewBox="18 15 92 92" className="size-9">
        <path d="M46 22A44 44 0 1 0 82 22V40A28 28 0 1 1 46 40Z" className={inverted ? 'fill-sky' : 'fill-primary'} />
        <path d="M56 16H72V96H56Z" className={inverted ? 'fill-surface' : 'fill-primary-pressed'} />
        <path d="M48 26 64 16V30L48 38Z" className={inverted ? 'fill-primary' : 'fill-sky'} />
      </svg>
      <span>
        Satu<span className={inverted ? 'text-sky' : 'text-primary'}>RT</span>
      </span>
    </span>
  );
}
