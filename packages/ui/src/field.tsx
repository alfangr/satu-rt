'use client';

import { clsx } from 'clsx';
import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type InputHTMLAttributes } from 'react';
import { groupDigits } from '@satu-rt/shared';

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
};

const inputClass =
  'min-h-12 w-full rounded-control border bg-field px-4 text-base focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50';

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

export type AmountInputProps = Omit<InputProps, 'type' | 'value' | 'onChange'> & {
  /** Digits only, without separators. */
  value: string;
  onChange: (digits: string) => void;
};

/** Whole rupiah, shown with thousand separators while typing. */
export function AmountInput({ value, onChange, ...props }: AmountInputProps) {
  return (
    <Input
      {...props}
      inputMode="numeric"
      value={groupDigits(value)}
      onChange={(event) => {
        const input = event.target;
        const before = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, '').length;
        const digits = input.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
        const text = groupDigits(digits);
        // Write the text here, so the caret stays behind the same digit instead of jumping to the end.
        let caret = 0;
        for (let seen = 0; caret < text.length && seen < before; caret++) if (text[caret] !== '.') seen++;
        input.value = text;
        input.setSelectionRange(caret, caret);
        onChange(digits);
      }}
    />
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
