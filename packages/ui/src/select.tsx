'use client';

import { clsx } from 'clsx';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';

type Option = { value: string; label: string };

export type SelectProps = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
};

/**
 * Every typed word must appear. A single letter first means a whole word, so "b 1" finds
 * block B and not every "Blok"; if that finds nothing it matches anywhere.
 */
function filter(options: Option[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const search = (whole: boolean) =>
    options.filter(({ label }) => {
      const text = label.toLowerCase();
      return words.every((word) => (whole && /^[a-z]$/.test(word) ? text.split(/\W+/).includes(word) : text.includes(word)));
    });
  const exact = search(true);
  return exact.length ? exact : search(false);
}

const isWide = () => window.matchMedia?.('(min-width: 640px) and (pointer: fine)').matches ?? false;

/** Under the field on wide screens, or above it when there is more room there. */
function placeUnder(trigger: HTMLElement): CSSProperties {
  const box = trigger.getBoundingClientRect();
  const width = Math.max(box.width, 240);
  const below = window.innerHeight - box.bottom - 12;
  const up = below < 280 && box.top > below;
  return {
    width,
    left: Math.max(8, Math.min(box.left, window.innerWidth - width - 8)),
    maxHeight: Math.min(360, up ? box.top - 12 : below),
    ...(up ? { bottom: window.innerHeight - box.top + 4 } : { top: box.bottom + 4 }),
  };
}

export function Select({ label, value, options, onChange, placeholder = 'Pilih', hint, error, disabled }: SelectProps) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const wasOpen = useRef(false);
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<CSSProperties>();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const selected = options.find((option) => option.value === value);
  const found = filter(options, query);

  function show() {
    if (!trigger.current) return;
    setStyle(isWide() ? placeUnder(trigger.current) : undefined);
    setQuery('');
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    setOpen(true);
  }

  function choose(option: Option) {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
    if (option.value !== value) onChange(option.value);
  }

  // The popover puts the list above everything, also above an open dialog, and closes it on Escape or a tap outside.
  useLayoutEffect(() => {
    if (!open || !panel.current) return;
    panel.current.showPopover?.();
    // On touch screens the keyboard would cover the list, so typing starts only when the search is tapped.
    if (isWide()) search.current?.focus({ preventScroll: true });
    else panel.current.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${id}-option-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active, id]);

  // A list placed under the field would be left behind when the page scrolls.
  useEffect(() => {
    if (!open || !style) return;
    const close = (event: Event) => {
      if (!panel.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('scroll', close, true);
    return () => window.removeEventListener('scroll', close, true);
  }, [open, style]);

  function onKeyDown(event: KeyboardEvent) {
    const last = found.length - 1;
    const next = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0) }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      setActive(next);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (found[active]) choose(found[active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    } else if (event.key === 'Tab') {
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label id={`${id}-label`} htmlFor={id} className="font-semibold">
        {label}
      </label>
      <button
        ref={trigger}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        onPointerDown={() => (wasOpen.current = open)}
        onClick={() => {
          if (!wasOpen.current) show();
          wasOpen.current = false;
        }}
        className={clsx(
          'flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-control border bg-field px-4 text-left',
          'focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
          error ? 'border-overdue' : 'border-control',
        )}
      >
        <span id={`${id}-value`} className={clsx('truncate', !selected && 'text-muted')}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown aria-hidden className={clsx('size-5 shrink-0 text-primary', open && 'rotate-180')} />
      </button>
      {(error || hint) && (
        <p id={`${id}-message`} className={error ? 'text-overdue' : 'text-muted'}>
          {error ?? hint}
        </p>
      )}
      {open && (
        <div
          ref={panel}
          popover="auto"
          tabIndex={-1}
          onKeyDown={onKeyDown}
          onToggle={(event) => event.newState === 'closed' && setOpen(false)}
          style={style}
          className={clsx(
            'fixed m-0 flex flex-col gap-2 overflow-hidden rounded-sheet border border-line bg-surface p-2 text-text shadow-layer outline-none',
            style ? 'inset-auto' : 'inset-x-3 top-3 bottom-auto max-h-[70dvh] w-auto backdrop:bg-text/40',
          )}
        >
          {!style && <p className="px-2 pt-1 text-lg font-bold">{label}</p>}
          <div className="relative shrink-0">
            <Search aria-hidden className="pointer-events-none absolute top-3.5 left-3 size-5 text-muted" />
            <input
              ref={search}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-activedescendant={found[active] ? `${id}-option-${active}` : undefined}
              aria-label={`Cari ${label.toLowerCase()}`}
              placeholder="Cari"
              autoComplete="off"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              className="min-h-12 w-full rounded-control border border-control bg-field pr-3 pl-10 focus-visible:outline-2 focus-visible:outline-primary"
            />
          </div>
          <ul id={`${id}-list`} role="listbox" aria-label={label} className="min-h-0 overflow-y-auto overscroll-contain">
            {found.map((option, index) => (
              <li
                key={option.value}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={option.value === value}
                onClick={() => choose(option)}
                onPointerMove={() => setActive(index)}
                className={clsx(
                  'flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-control px-3 py-2',
                  index === active && 'bg-sky',
                  option.value === value && 'font-bold text-primary',
                )}
              >
                {option.label}
                {option.value === value && <Check aria-hidden className="size-5 shrink-0" />}
              </li>
            ))}
          </ul>
          {found.length === 0 && (
            <p role="status" className="px-3 pb-2 text-muted">
              Tidak ada hasil.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
