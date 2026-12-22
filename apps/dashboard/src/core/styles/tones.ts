import type { BadgeTone } from '@/shared/components/ui/badge';

/** Status → badge colour. Colour is never the only signal: every badge also carries its label. */
const TONES: Record<string, BadgeTone> = {
  // farmer
  PROSPECT: 'neutral',
  ONBOARDED: 'info',
  ACTIVE: 'success',
  INACTIVE: 'muted',
  // partnership
  IN_DISCUSSION: 'info',
  SAMPLING: 'accent',
  MOU_SIGNED: 'success',
  PAUSED: 'warning',
  ENDED: 'muted',
  // stores
  PLANNED: 'neutral',
  UNDER_SETUP: 'accent',
  OPERATIONAL: 'success',
  TEMPORARILY_CLOSED: 'warning',
  CLOSED: 'muted',
  // requests
  OPEN: 'danger',
  ACKNOWLEDGED: 'warning',
  IN_PROGRESS: 'info',
  ON_HOLD: 'warning',
  RESOLVED: 'success',
  REJECTED: 'muted',
  // priority
  LOW: 'muted',
  MEDIUM: 'neutral',
  HIGH: 'warning',
  URGENT: 'danger',
  // assistance
  APPROVED: 'info',
  DELIVERED: 'accent',
  VERIFIED: 'success',
  CANCELLED: 'muted',
  IN_KIND: 'accent',
  ECONOMIC: 'success',
  SERVICE: 'info',
  NOT_APPLICABLE: 'muted',
  DUE: 'warning',
  PARTIALLY_REPAID: 'info',
  REPAID: 'success',
  OVERDUE: 'danger',
  WRITTEN_OFF: 'muted',
  // stock
  OK: 'success',
  LOW_STOCK: 'warning',
  CRITICAL: 'danger',
  OUT: 'danger',
  // kinds
  ISSUE: 'danger',
  REQUIREMENT: 'info',
  RAW: 'neutral',
  PROCESSED: 'info',
  PACKED: 'accent',
};

export const toneFor = (value?: string | null): BadgeTone =>
  value ? (TONES[value] ?? 'neutral') : 'neutral';
