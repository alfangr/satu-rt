import { useId, type SelectHTMLAttributes } from 'react';

export function Select({
  label,
  options,
  hint,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string; options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <select
        id={id}
        className="min-h-12 w-full rounded-control border border-control bg-surface px-3 text-base focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <p className="text-muted">{hint}</p>}
    </div>
  );
}
