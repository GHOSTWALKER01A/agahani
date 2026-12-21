'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './button';
import { Input } from './input';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
}

/** Accessible native modal dialog replacing blocking `window.confirm` browser popups. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-full max-w-md rounded-xl border border-ink-200 bg-white p-0 text-ink-900 shadow-2xl backdrop:bg-ink-900/45"
    >
      {open && (
        <div className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="font-display text-xl text-neel-900">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-ink-500 hover:bg-ink-100"
              aria-label="Close dialog"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="text-sm leading-relaxed text-ink-600">{description}</div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={onClose} disabled={loading}>
              {cancelLabel}
            </Button>
            <Button
              variant={tone === 'danger' ? 'danger' : 'primary'}
              loading={loading}
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}

interface PromptDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (value: string) => void;
  title: ReactNode;
  description: ReactNode;
  label: string;
  placeholder?: string;
  submitLabel?: string;
  initialValue?: string;
  loading?: boolean;
}

/** Accessible native modal prompt replacing `window.prompt` with inline validation. */
export function PromptDialog({
  open,
  onClose,
  onSubmit,
  title,
  description,
  label,
  placeholder,
  submitLabel = 'Submit',
  initialValue = '',
  loading,
}: PromptDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const inputId = useId();
  const [value, setValue] = useState(initialValue);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValue(initialValue);
      setErr(null);
    }
  }, [open, initialValue]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length < 3) {
      setErr('Please enter at least 3 characters.');
      return;
    }
    onSubmit(trimmed);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-full max-w-md rounded-xl border border-ink-200 bg-white p-0 text-ink-900 shadow-2xl backdrop:bg-ink-900/45"
    >
      {open && (
        <form onSubmit={handleFormSubmit} className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="font-display text-xl text-neel-900">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-ink-500 hover:bg-ink-100"
              aria-label="Close dialog"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="text-sm text-ink-600">{description}</div>
          <div className="space-y-1.5">
            <label htmlFor={inputId} className="block text-sm font-medium text-ink-800">
              {label}
            </label>
            <Input
              id={inputId}
              autoFocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (err) setErr(null);
              }}
              placeholder={placeholder}
              aria-invalid={Boolean(err)}
            />
            {err && <p className="text-xs text-sindoor-700">{err}</p>}
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              {submitLabel}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
