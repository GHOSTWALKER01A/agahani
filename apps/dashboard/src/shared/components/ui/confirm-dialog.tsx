'use client';

import { useId, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './button';
import { Input } from './input';
import { useNativeDialog } from './use-native-dialog';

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
  // Locked while the action runs, so Esc or a backdrop click can't hide an in-flight request.
  const { requestClose, ...dialog } = useNativeDialog(open, onClose, !!loading);
  const titleId = useId();

  return (
    <dialog
      {...dialog}
      aria-labelledby={titleId}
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
              onClick={requestClose}
              disabled={loading}
              className="rounded p-1 text-ink-500 hover:bg-ink-100 disabled:opacity-50"
              aria-label="Close dialog"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="text-sm leading-relaxed text-ink-600">{description}</div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={requestClose} disabled={loading}>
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
export function PromptDialog({ open, onClose, loading, ...rest }: PromptDialogProps) {
  const { requestClose, ...dialog } = useNativeDialog(open, onClose, !!loading);
  const titleId = useId();

  return (
    <dialog
      {...dialog}
      aria-labelledby={titleId}
      className="m-auto w-full max-w-md rounded-xl border border-ink-200 bg-white p-0 text-ink-900 shadow-2xl backdrop:bg-ink-900/45"
    >
      {/* Mounted only while open, so the field starts from initialValue on every opening. */}
      {open && (
        <PromptForm {...rest} titleId={titleId} loading={loading} requestClose={requestClose} />
      )}
    </dialog>
  );
}

function PromptForm({
  onSubmit,
  title,
  description,
  label,
  placeholder,
  submitLabel = 'Submit',
  initialValue = '',
  loading,
  titleId,
  requestClose,
}: Omit<PromptDialogProps, 'open' | 'onClose'> & { titleId: string; requestClose: () => void }) {
  const inputId = useId();
  const [value, setValue] = useState(initialValue);
  const [err, setErr] = useState<string | null>(null);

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
    <form onSubmit={handleFormSubmit} className="space-y-4 p-6">
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="font-display text-xl text-neel-900">
          {title}
        </h2>
        <button
          type="button"
          onClick={requestClose}
          disabled={loading}
          className="rounded p-1 text-ink-500 hover:bg-ink-100 disabled:opacity-50"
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
          aria-describedby={err ? `${inputId}-error` : undefined}
        />
        {err && (
          <p id={`${inputId}-error`} role="alert" className="text-xs text-sindoor-700">
            {err}
          </p>
        )}
      </div>
      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={requestClose} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
