'use client';

import { clsx } from 'clsx';
import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type InputHTMLAttributes } from 'react';

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
};

const inputClass =
  'min-h-12 w-full rounded-control border bg-surface px-3 text-base focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50';

export function Input({ label, hint, error, className, id, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="font-semibold">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={clsx(inputClass, error ? 'border-overdue' : 'border-control', className)}
        {...props}
      />
      {message && (
        <p id={messageId} className={error ? 'text-overdue' : 'text-muted'}>
          {message}
        </p>
      )}
    </div>
  );
}

export type PinInputProps = Omit<InputProps, 'type' | 'value' | 'onChange'> & {
  value: string;
  onChange: (pin: string) => void;
};

export function PinInput({ value, onChange, className, ...props }: PinInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <Input
        {...props}
        type={visible ? 'text' : 'password'}
        inputMode="numeric"
        autoComplete={props.autoComplete ?? 'current-password'}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
        className={clsx('text-2xl tracking-[0.5em] tabular-nums', className)}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 self-start font-semibold text-primary"
      >
        {visible ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
        {visible ? 'Sembunyikan PIN' : 'Lihat PIN'}
      </button>
    </div>
  );
}
