'use client';

import { useEffect, useRef, type MouseEvent, type SyntheticEvent } from 'react';

/**
 * Wires a native `<dialog>` to a controlled `open` prop.
 *
 * - `showModal()` / `close()` follow `open`. A programmatic `close()` also fires the native
 *   `close` event, so `onClose` is only reported while the parent still thinks it is open
 *   (otherwise every close ran the parent's handler twice).
 * - While `locked` (e.g. a request is in flight) Esc and backdrop clicks are ignored.
 */
export function useNativeDialog(open: boolean, onClose: () => void, locked = false) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const requestClose = () => {
    if (!locked) onClose();
  };

  return {
    ref,
    onClose: () => {
      if (open) onClose();
    },
    onCancel: (e: SyntheticEvent<HTMLDialogElement>) => {
      e.preventDefault();
      requestClose();
    },
    onClick: (e: MouseEvent<HTMLDialogElement>) => {
      if (e.target === e.currentTarget) requestClose();
    },
    requestClose,
  };
}
