'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { LoaderCircle, X } from 'lucide-react';
import { fullName, type FarmerListItem, type FpoListItem, type Paginated } from '@agahani/shared';
import { Field } from '@/components/ui/field';
import { useApi } from '@/lib/queries';
import { qs } from '@/lib/api';
import { cn } from '@/lib/cn';
import { errorAt } from './fields';

export interface PickedEntity {
  id: string;
  label: string;
  sub?: string;
}

interface AsyncPickerProps {
  id: string;
  value: PickedEntity | null;
  onChange: (v: PickedEntity | null) => void;
  search: (q: string) => { items: PickedEntity[]; loading: boolean };
  placeholder: string;
  invalid?: boolean;
}

/** Combobox that searches the API as you type. */
function AsyncPicker({ id, value, onChange, search, placeholder, invalid }: AsyncPickerProps) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    const close = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const { items, loading } = search(open ? debounced : '__closed__');

  if (value) {
    return (
      <div className="flex h-10 items-center justify-between rounded-md border border-ink-300 bg-neel-50/60 px-3">
        <span className="truncate text-[15px]">
          <span className="font-medium text-ink-900">{value.label}</span>
          {value.sub && <span className="ml-2 text-sm text-ink-500">{value.sub}</span>}
        </span>
        <button type="button" onClick={() => onChange(null)} className="rounded p-1 text-ink-500 hover:bg-ink-100" aria-label={`Clear ${value.label}`}>
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div ref={wrap} className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid}
        autoComplete="off"
        value={query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, items.length - 1));
          if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
          if (e.key === 'Enter' && items[active]) {
            e.preventDefault();
            onChange(items[active]);
            setOpen(false);
          }
          if (e.key === 'Escape') setOpen(false);
        }}
        className={cn(
          'h-10 w-full rounded-md border border-ink-300 bg-white px-3 text-[15px] placeholder:text-ink-400 focus:border-neel-600 focus:outline-none',
          invalid && 'border-sindoor-500',
        )}
      />
      {open && (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-ink-200 bg-white py-1 shadow-lg">
          {loading && (
            <li className="flex items-center gap-2 px-3 py-2 text-sm text-ink-500">
              <LoaderCircle className="size-4 animate-spin" /> Searching
            </li>
          )}
          {!loading && !items.length && <li className="px-3 py-2 text-sm text-ink-500">No matches. Try a name, code, phone or village.</li>}
          {items.map((item, i) => (
            <li
              key={item.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item);
                setOpen(false);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn('cursor-pointer px-3 py-2', i === active && 'bg-haldi-50')}
            >
              <span className="block font-medium text-ink-900">{item.label}</span>
              {item.sub && <span className="block text-sm text-ink-500">{item.sub}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function useFarmerSearch(q: string) {
  const closed = q === '__closed__';
  const { data, isFetching } = useApi<Paginated<FarmerListItem>>(['farmers', 'picker', q], closed ? null : `/farmers${qs({ pageSize: 8, search: q })}`, { staleTime: 30_000 });
  return {
    loading: isFetching,
    items: (data?.items ?? []).map((f) => ({ id: f.id, label: fullName(f), sub: `${f.code}, ${f.village}, ${f.district}` })),
  };
}

function useFpoSearch(q: string) {
  const closed = q === '__closed__';
  const { data, isFetching } = useApi<Paginated<FpoListItem>>(['fpos', 'picker', q], closed ? null : `/fpos${qs({ pageSize: 8, search: q })}`, { staleTime: 30_000 });
  return {
    loading: isFetching,
    items: (data?.items ?? []).map((f) => ({ id: f.id, label: f.name, sub: `${f.code}, ${f.district}` })),
  };
}

interface EntityFieldProps {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  initial?: PickedEntity | null;
  className?: string;
  onPicked?: (v: PickedEntity | null) => void;
}

function EntityField({ kind, name, label, hint, required, initial, className, onPicked }: EntityFieldProps & { kind: 'farmer' | 'fpo' }) {
  const { control, formState } = useFormContext();
  const [picked, setPicked] = useState<PickedEntity | null>(initial ?? null);
  useEffect(() => setPicked(initial ?? null), [initial]);
  const error = errorAt(formState.errors, name);
  return (
    <Field label={label} hint={hint} error={error} required={required} htmlFor={name} className={className}>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <AsyncPicker
            id={name}
            invalid={!!error}
            value={field.value ? picked ?? { id: String(field.value), label: 'Selected' } : null}
            onChange={(v) => {
              setPicked(v);
              field.onChange(v?.id ?? '');
              onPicked?.(v);
            }}
            search={kind === 'farmer' ? useFarmerSearch : useFpoSearch}
            placeholder={kind === 'farmer' ? 'Search by name, code, phone or village' : 'Search FPOs by name, code or district'}
          />
        )}
      />
    </Field>
  );
}

export const FarmerPickerField = (p: EntityFieldProps) => <EntityField kind="farmer" {...p} />;
export const FpoPickerField = (p: EntityFieldProps) => <EntityField kind="fpo" {...p} />;
