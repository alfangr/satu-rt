import { useId, type SelectHTMLAttributes } from 'react';

export function Select({
  label,
  options,
  hint,
  error,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string; error?: string; options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        className={`${error ? 'border-overdue' : 'border-control'} min-h-12 w-full rounded-control border bg-surface px-3 text-base focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50`}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {(error || hint) && (
        <p id={`${id}-message`} className={error ? 'text-overdue' : 'text-muted'}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
