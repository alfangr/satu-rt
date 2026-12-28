import { clsx } from 'clsx';
import { LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';

const variants = {
  primary: 'bg-primary text-surface active:bg-primary-pressed',
  secondary: 'border border-control bg-surface text-text active:bg-bg',
  danger: 'border border-overdue bg-surface text-overdue active:bg-overdue-bg',
  ghost: 'text-primary active:bg-line',
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: 'md' | 'lg';
  loading?: boolean;
  block?: boolean;
};

export function buttonClass({
  variant = 'primary',
  size = 'md',
  block = false,
}: Pick<ButtonProps, 'variant' | 'size' | 'block'> = {}) {
  return clsx(
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-control px-4 font-semibold',
    'transition-transform duration-100 ease-out active:scale-[0.98] motion-reduce:transform-none',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    'disabled:cursor-not-allowed disabled:opacity-50',
    size === 'lg' ? 'min-h-13 text-lg' : 'min-h-11 text-base',
    block && 'w-full',
    variants[variant],
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  block = false,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(buttonClass({ variant, size, block }), className)}
      {...props}
    >
      {loading && <LoaderCircle aria-hidden className="size-5 animate-spin motion-reduce:animate-none" />}
      {children}
    </button>
  );
}
