'use client';

import type { InputHTMLAttributes, ReactNode } from 'react';
import {
  Controller,
  useFormContext,
  useFormState,
  type FieldErrors,
  type FieldValues,
} from 'react-hook-form';
import { Field } from '@/shared/components/ui/field';
import { Input, Select, Textarea, type SelectOption } from '@/shared/components/ui/input';
import { ChipToggleGroup, Switch, TagInput } from '@/shared/components/ui/chips';

/** Reads a nested error message ("crops.0.areaAcres"). */
export function errorAt(errors: FieldErrors<FieldValues>, name: string): string | undefined {
  let node: unknown = errors;
  for (const part of name.split('.')) {
    if (!node || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  const msg = (node as { message?: unknown } | undefined)?.message;
  return typeof msg === 'string' ? msg : undefined;
}

interface Base {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
}

export function TextField({
  name,
  label,
  hint,
  required,
  className,
  ...input
}: Base & Omit<InputHTMLAttributes<HTMLInputElement>, 'name'>) {
  const { register, control } = useFormContext();
  // Subscribes to this field only, and stays current under the React Compiler.
  const { errors } = useFormState({ control, name });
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
      <Input
        id={name}
        aria-invalid={!!error}
        aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        {...register(name)}
        {...input}
      />
    </Field>
  );
}

export function NumberField({
  suffix,
  ...props
}: Base & {
  suffix?: string;
  step?: string;
  min?: number;
  max?: number;
  placeholder?: string;
  disabled?: boolean;
}) {
  const { register, control } = useFormContext();
  const {
    name,
    label,
    hint,
    required,
    className,
    step = 'any',
    min,
    max,
    placeholder,
    disabled,
  } = props;
  const { errors } = useFormState({ control, name });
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
      <div className="relative">
        <Input
          id={name}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={!!error}
          className={suffix ? 'pr-16' : undefined}
          {...register(name)}
        />
        {suffix && (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-500">
            {suffix}
          </span>
        )}
      </div>
    </Field>
  );
}

export function DateField(props: Base & { max?: string; min?: string }) {
  return <TextField {...props} type="date" />;
}

export function SelectField({
  name,
  label,
  hint,
  required,
  className,
  options,
  placeholder = 'Choose…',
  disabled,
}: Base & { options: readonly SelectOption[]; placeholder?: string | null; disabled?: boolean }) {
  const { register, control } = useFormContext();
  // Subscribes to this field only, and stays current under the React Compiler.
  const { errors } = useFormState({ control, name });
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
      <Select
        id={name}
        options={options}
        placeholder={placeholder ?? undefined}
        disabled={disabled}
        aria-invalid={!!error}
        {...register(name)}
      />
    </Field>
  );
}

export function TextareaField({
  name,
  label,
  hint,
  required,
  className,
  rows,
  placeholder,
}: Base & { rows?: number; placeholder?: string }) {
  const { register, control } = useFormContext();
  // Subscribes to this field only, and stays current under the React Compiler.
  const { errors } = useFormState({ control, name });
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
      <Textarea
        id={name}
        rows={rows}
        placeholder={placeholder}
        aria-invalid={!!error}
        {...register(name)}
      />
    </Field>
  );
}

export function SwitchField({
  name,
  label,
  description,
  className,
}: {
  name: string;
  label: string;
  description?: string;
  className?: string;
}) {
  const { control } = useFormContext();
  const { errors } = useFormState({ control, name });
  const error = errorAt(errors, name);
  return (
    <div className={className}>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <Switch
            id={name}
            checked={!!field.value}
            onChange={field.onChange}
            label={label}
            description={description}
          />
        )}
      />
      {error && (
        <p className="mt-1 text-sm text-sindoor-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ChipsField({
  name,
  label,
  hint,
  options,
  className,
}: Base & { options: readonly SelectOption[] }) {
  const { control } = useFormContext();
  const { errors } = useFormState({ control, name });
  const error = errorAt(errors, name);
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <ChipToggleGroup
            label={typeof label === 'string' ? label : name}
            options={options}
            value={(field.value as string[]) ?? []}
            onChange={field.onChange}
          />
        )}
      />
    </Field>
  );
}

export function TagsField({
  name,
  label,
  hint,
  required,
  className,
  suggestions,
  placeholder,
}: Base & { suggestions?: readonly string[]; placeholder?: string }) {
  const { control } = useFormContext();
  const { errors } = useFormState({ control, name });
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
        render={({ field }) => (
          <TagInput
            id={name}
            value={(field.value as string[]) ?? []}
            onChange={field.onChange}
            suggestions={suggestions}
            placeholder={placeholder}
          />
        )}
      />
    </Field>
  );
}
