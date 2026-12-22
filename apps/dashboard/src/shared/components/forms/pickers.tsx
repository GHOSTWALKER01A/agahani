'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Controller, useFormContext, useFormState } from 'react-hook-form';
import { LoaderCircle, X } from 'lucide-react';
import { fullName, type FarmerListItem, type FpoListItem, type Paginated } from '@agahani/shared';
import { qs, api } from '@/core/api/client';
import { cn } from '@/core/utils/cn';
import { Field } from '@/shared/components/ui/field';
import { errorAt } from './fields';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { farmerKeys, fpoKeys } from '@/core/api/query-keys';

export interface PickedEntity {
  id: string;
  label: string;
  sub?: string;
}

interface AsyncPickerUiProps {
  id: string;
  value: PickedEntity | null;
  onChange: (v: PickedEntity | null) => void;
  items: PickedEntity[];
  loading: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  onQueryChange: (q: string) => void;
  placeholder: string;
  invalid?: boolean;
}

/** Controlled async entity combobox with keyboard navigation and zero hook-as-prop calls. */
function AsyncPickerView({
  id,
  value,
  onChange,
  items,
  loading,
  open,
  onOpenChange,
  query,
  onQueryChange,
  placeholder,
  invalid,
}: AsyncPickerUiProps) {
  const [active, setActive] = useState(0);
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) =>
      !wrap.current?.contains(e.target as Node) && onOpenChange(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [onOpenChange]);

  if (value) {
    return (
      <div className="flex h-10 items-center justify-between rounded-md border border-ink-300 bg-neel-50/60 px-3">
        <span className="truncate text-[15px]">
          <span className="font-medium text-ink-900">{value.label}</span>
          {value.sub && <span className="ml-2 text-sm text-ink-500">{value.sub}</span>}
        </span>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="rounded p-1 text-ink-500 hover:bg-ink-100"
          aria-label={`Clear ${value.label}`}
        >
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
        onFocus={() => onOpenChange(true)}
        onChange={(e) => {
          onQueryChange(e.target.value);
          onOpenChange(true);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, items.length - 1));
          if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
          if (e.key === 'Enter' && items[active]) {
            e.preventDefault();
            onChange(items[active]);
            onOpenChange(false);
          }
          if (e.key === 'Escape') onOpenChange(false);
        }}
        className={cn(
          'h-10 w-full rounded-md border border-ink-300 bg-white px-3 text-[15px] placeholder:text-ink-400 focus:border-neel-600 focus:outline-none',
          invalid && 'border-sindoor-500',
        )}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-ink-200 bg-white py-1 shadow-lg"
        >
          {loading && (
            <li className="flex items-center gap-2 px-3 py-2 text-sm text-ink-500">
              <LoaderCircle className="size-4 animate-spin" /> Searching
            </li>
          )}
          {!loading && !items.length && (
            <li className="px-3 py-2 text-sm text-ink-500">
              No matches. Try a name, code, phone or village.
            </li>
          )}
          {items.map((item, i) => (
            <li
              key={item.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item);
                onOpenChange(false);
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

function useDebouncedQuery() {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  return { query, setQuery, debounced, open, setOpen };
}

// Shared code can't import feature factories, so the pickers build their queries here from the
// canonical keys. Both nest under their domain root, so farmer/FPO writes refresh them.
const farmerPickerQuery = (search: string) =>
  queryOptions({
    queryKey: farmerKeys.picker(search),
    queryFn: ({ signal }) =>
      api.get<Paginated<FarmerListItem>>(`/farmers${qs({ pageSize: 8, search })}`, { signal }),
    staleTime: 30_000,
  });

const fpoPickerQuery = (search: string) =>
  queryOptions({
    queryKey: fpoKeys.picker(search),
    queryFn: ({ signal }) =>
      api.get<Paginated<FpoListItem>>(`/fpos${qs({ pageSize: 8, search })}`, { signal }),
    staleTime: 30_000,
  });

function FarmerPickerInput(p: {
  id: string;
  value: PickedEntity | null;
  onChange: (v: PickedEntity | null) => void;
  invalid?: boolean;
}) {
  const { query, setQuery, debounced, open, setOpen } = useDebouncedQuery();
  const { data, isFetching } = useQuery({ ...farmerPickerQuery(debounced), enabled: open });
  const items = (data?.items ?? []).map((f) => ({
    id: f.id,
    label: fullName(f),
    sub: `${f.code}, ${f.village}, ${f.district}`,
  }));
  return (
    <AsyncPickerView
      id={p.id}
      value={p.value}
      onChange={p.onChange}
      items={items}
      loading={isFetching}
      open={open}
      onOpenChange={setOpen}
      query={query}
      onQueryChange={setQuery}
      placeholder="Search by name, code, phone or village"
      invalid={p.invalid}
    />
  );
}

function FpoPickerInput(p: {
  id: string;
  value: PickedEntity | null;
  onChange: (v: PickedEntity | null) => void;
  invalid?: boolean;
}) {
  const { query, setQuery, debounced, open, setOpen } = useDebouncedQuery();
  const { data, isFetching } = useQuery({ ...fpoPickerQuery(debounced), enabled: open });
  const items = (data?.items ?? []).map((f) => ({
    id: f.id,
    label: f.name,
    sub: `${f.code}, ${f.district}`,
  }));
  return (
    <AsyncPickerView
      id={p.id}
      value={p.value}
      onChange={p.onChange}
      items={items}
      loading={isFetching}
      open={open}
      onOpenChange={setOpen}
      query={query}
      onQueryChange={setQuery}
      placeholder="Search FPOs by name, code or district"
      invalid={p.invalid}
    />
  );
}

export interface EntityFieldProps {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  initial?: PickedEntity | null;
  className?: string;
  onPicked?: (v: PickedEntity | null) => void;
}

function EntityField({
  kind,
  name,
  label,
  hint,
  required,
  initial,
  className,
  onPicked,
}: EntityFieldProps & { kind: 'farmer' | 'fpo' }) {
  const { control } = useFormContext();
  const { errors } = useFormState({ control, name });
  const [picked, setPicked] = useState<PickedEntity | null>(initial ?? null);
  // Follow a new `initial` (e.g. the prefilled record finished loading) during render rather than
  // in an effect, which would paint the stale label first.
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setPicked(initial ?? null);
  }
  const error = errorAt(errors, name);

  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      htmlFor={name}
      className={className}
    >
      <Controller
        name={name}
        control={control}
        render={({ field }) => {
          const val = field.value
            ? (picked ?? { id: String(field.value), label: 'Selected' })
            : null;
          const handleChange = (v: PickedEntity | null) => {
            setPicked(v);
            field.onChange(v?.id ?? '');
            onPicked?.(v);
          };
          return kind === 'farmer' ? (
            <FarmerPickerInput id={name} value={val} onChange={handleChange} invalid={!!error} />
          ) : (
            <FpoPickerInput id={name} value={val} onChange={handleChange} invalid={!!error} />
          );
        }}
      />
    </Field>
  );
}

export const FarmerPickerField = (p: EntityFieldProps) => <EntityField kind="farmer" {...p} />;
export const FpoPickerField = (p: EntityFieldProps) => <EntityField kind="fpo" {...p} />;
