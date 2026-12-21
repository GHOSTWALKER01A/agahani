import type { ReactNode } from 'react';
import { humanize } from '@agahani/shared';
import { cn } from '@/core/utils/cn';
import { toneFor } from '@/core/styles/tones';

export type BadgeTone = 'neutral' | 'muted' | 'info' | 'success' | 'warning' | 'danger' | 'accent';

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-ink-100 text-ink-800',
  muted: 'bg-ink-50 text-ink-500 ring-1 ring-inset ring-ink-200',
  info: 'bg-neel-50 text-neel-800',
  success: 'bg-dhaan-50 text-dhaan-700',
  warning: 'bg-haldi-50 text-haldi-700',
  danger: 'bg-sindoor-50 text-sindoor-700',
  accent: 'bg-haldi-100 text-neel-900',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[13px] font-medium whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Badge for an enum value: picks its tone and label automatically. */
export function StatusBadge({ value, className }: { value?: string | null; className?: string }) {
  if (!value) return <span className="text-ink-400">—</span>;
  return (
    <Badge tone={toneFor(value)} className={className}>
      {humanize(value)}
    </Badge>
  );
}
