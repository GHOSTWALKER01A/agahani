'use client';

import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/core/utils/cn';
import { useFieldControlProps } from './field-context';

const base =
  'w-full rounded-md border border-ink-300 bg-white px-3 text-[15px] text-ink-900 placeholder:text-ink-400 transition-colors hover:border-ink-400 focus:border-neel-600 focus:outline-none focus-visible:outline-2 focus-visible:outline-haldi-500 disabled:bg-ink-50 disabled:text-ink-500 aria-[invalid=true]:border-sindoor-500';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    const field = useFieldControlProps(props);
    return <input ref={ref} className={cn(base, 'h-10', className)} {...props} {...field} />;
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, rows = 3, ...props }, ref) {
  const field = useFieldControlProps(props);
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(base, 'py-2 leading-relaxed', className)}
      {...props}
      {...field}
    />
  );
});

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: readonly SelectOption[];
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, options, placeholder, ...props },
  ref,
) {
  const field = useFieldControlProps(props);
  return (
    <div className="relative">
      <select
        ref={ref}
        className={cn(base, 'h-10 appearance-none pr-9', className)}
        {...props}
        {...field}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-500"
        aria-hidden
      />
    </div>
  );
});
