'use client';

import { createContext, useContext } from 'react';

export interface FieldControl {
  /** The id the field's <label htmlFor> points at. */
  id: string;
  /** The id of the error (or, when there is none, the hint) paragraph. */
  describedBy?: string;
  invalid: boolean;
}

/**
 * Lets <Field> hand its id, description and error state to the one control inside it, so the
 * label is associated and screen readers announce the hint or error with the control.
 */
export const FieldControlContext = createContext<FieldControl | null>(null);

/** Props a form control should merge in: anything the caller set explicitly wins. */
export function useFieldControlProps(props: {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
}) {
  const field = useContext(FieldControlContext);
  return {
    id: props.id ?? field?.id,
    'aria-describedby': props['aria-describedby'] ?? field?.describedBy,
    'aria-invalid': props['aria-invalid'] ?? (field?.invalid ? true : undefined),
  };
}
