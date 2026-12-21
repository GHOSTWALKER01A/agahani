'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { IconClose } from './Icons';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  closeLabel?: string;
  headerVariant?: 'navy' | 'plain' | 'none';
  maxWidthClass?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/**
 * Accessible public dialog shell with focus-trap, Escape dismissal, backdrop click,
 * focus restoration to the opener element, and body scroll lock.
 */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  closeLabel = 'Close',
  headerVariant = 'navy',
  maxWidthClass = 'sm:max-w-2xl',
  bodyClassName = 'overflow-y-auto',
  children,
}: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    openerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      if (closeBtnRef.current) {
        closeBtnRef.current.focus();
      } else {
        const first = dialogRef.current?.querySelector<HTMLElement>(
          'button, [href], input, select, textarea',
        );
        first?.focus();
      }
    }, 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      requestAnimationFrame(() => openerRef.current?.focus());
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-neel-950/75 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={`flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white text-ink-900 shadow-2xl sm:rounded-2xl ${maxWidthClass}`}
      >
        {headerVariant === 'navy' && title && (
          <div className="flex items-center justify-between border-b border-ink-200 bg-neel-900 px-5 py-4 text-white">
            <div>
              <h3 id={titleId} className="font-display text-2xl leading-tight text-haldi-400">
                {title}
              </h3>
              {subtitle && <p className="mt-0.5 text-xs text-neel-200">{subtitle}</p>}
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex size-10 items-center justify-center rounded-lg text-neel-100 hover:bg-neel-800 hover:text-white"
            >
              <IconClose className="size-5" />
            </button>
          </div>
        )}

        {headerVariant === 'plain' && title && (
          <div className="flex items-start justify-between gap-4 border-b border-ink-200 bg-white px-6 py-4">
            <h3 id={titleId} className="font-display text-2xl text-neel-900">
              {title}
            </h3>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex size-9 items-center justify-center rounded-lg text-ink-600 hover:bg-paper-100"
            >
              <IconClose className="size-5" />
            </button>
          </div>
        )}

        <div className={bodyClassName}>{children}</div>
      </div>
    </div>
  );
}
