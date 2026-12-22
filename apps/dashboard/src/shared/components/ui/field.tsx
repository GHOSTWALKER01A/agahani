'use client';

import { useId, type ReactNode } from 'react';
import { cn } from '@/core/utils/cn';
import { FieldControlContext } from './field-context';

interface FieldProps {
  label?: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function Field({ label, htmlFor, hint, error, required, className, children }: FieldProps) {
  // Without an explicit htmlFor the label used to point at nothing and the error ids rendered as
  // "undefined-error"; generate a stable id instead and give it to the control via context.
  const autoId = useId();
  const id = htmlFor ?? autoId;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-ink-800">
          {label}
          {required && (
            <span className="ml-0.5 text-sindoor-600" aria-hidden>
              *
            </span>
          )}
        </label>
      )}
      <FieldControlContext.Provider value={{ id, describedBy, invalid: !!error }}>
        {children}
      </FieldControlContext.Provider>
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-sindoor-700">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-ink-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A titled group of fields inside a form step. */
export function FieldGroup({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={cn('border-t border-ink-200 pt-5 first:border-t-0 first:pt-0', className)}>
      <legend className="sr-only">{title}</legend>
      <h3 className="text-[15px] font-semibold text-ink-900" aria-hidden>
        {title}
      </h3>
      {description && <p className="mt-0.5 text-sm text-ink-500">{description}</p>}
      <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
