'use client';

import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/core/utils/cn';
import { reconcileSearchDraft } from '@/core/utils/forms';

export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  const [lastEmitted, setLastEmitted] = useState<string | null>(null);
  // Adjust state while rendering when the prop changes (no effect needed, no extra paint).
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(reconcileSearchDraft(draft, lastEmitted, value));
  }
  // An effect event, so a parent passing a new onChange each render doesn't restart the debounce.
  const emit = useEffectEvent((next: string) => {
    setLastEmitted(next);
    onChange(next);
  });
  useEffect(() => {
    if (draft === value) return;
    const t = setTimeout(() => emit(draft), 300);
    return () => clearTimeout(t);
  }, [draft, value]);
  return (
    <div className="relative w-full sm:w-72">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400"
        aria-hidden
      />
      <input
        type="search"
        aria-label={label}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-md border border-ink-300 bg-white pr-3 pl-9 text-[15px] placeholder:text-ink-400 focus:border-neel-600 focus:outline-none"
      />
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-sm text-center">
      <p className="font-medium text-ink-900">{title}</p>
      {body && <p className="mt-1 text-sm text-ink-500">{body}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/** A row of key figures in one bordered band (not separate cards). */
export function StatBand({
  items,
  className,
}: {
  items: {
    label: string;
    value: ReactNode;
    sub?: ReactNode;
    tone?: 'danger' | 'warning' | 'default';
  }[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        'grid grid-cols-2 overflow-hidden rounded-lg border border-ink-200 bg-white sm:grid-cols-3 xl:grid-cols-6',
        className,
      )}
    >
      {items.map((s) => (
        <div
          key={s.label}
          className="border-ink-200 px-4 py-3.5 not-last:border-b sm:border-r xl:border-b-0"
        >
          <dt className="text-sm text-ink-500">{s.label}</dt>
          <dd
            className={cn(
              'mt-0.5 text-2xl font-semibold tabular-nums',
              s.tone === 'danger'
                ? 'text-sindoor-700'
                : s.tone === 'warning'
                  ? 'text-haldi-700'
                  : 'text-ink-900',
            )}
          >
            {s.value}
          </dd>
          {s.sub && <dd className="mt-0.5 text-[13px] text-ink-500">{s.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Definition list for detail views. */
export function DetailList({
  items,
  columns = 2,
}: {
  items: { label: string; value: ReactNode }[];
  columns?: 1 | 2 | 3;
}) {
  return (
    <dl
      className={cn(
        'grid gap-x-6 gap-y-3',
        columns === 1
          ? 'grid-cols-1'
          : columns === 2
            ? 'grid-cols-1 sm:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-3',
      )}
    >
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-[13px] text-ink-500">{i.label}</dt>
          <dd className="mt-0.5 break-words text-ink-900">
            {i.value === null || i.value === undefined || i.value === '' ? (
              <span className="text-ink-400">—</span>
            ) : (
              i.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-lg border border-ink-200 bg-white', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-3">
          {title && <h2 className="font-semibold text-ink-900">{title}</h2>}
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

/** Coverage bar: stock on hand vs required. */
export function Meter({ value, tone }: { value: number; tone: 'success' | 'warning' | 'danger' }) {
  const color =
    tone === 'success' ? 'bg-dhaan-600' : tone === 'warning' ? 'bg-haldi-500' : 'bg-sindoor-600';
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-1.5 w-20 overflow-hidden rounded-full bg-ink-100"
        role="meter"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Coverage of required quantity"
      >
        <div
          className={cn('h-full rounded-full', color)}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      <span className="text-[13px] text-ink-600 tabular-nums">{Math.round(value)}%</span>
    </div>
  );
}
