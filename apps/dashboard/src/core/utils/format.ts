const dateFmt = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const dateTimeFmt = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

export const formatDate = (iso?: string | null) => (iso ? dateFmt.format(new Date(iso)) : '—');
export const formatDateTime = (iso?: string | null) =>
  iso ? dateTimeFmt.format(new Date(iso)) : '—';

/** "5 min ago". In components pass `now` from useNow(), so the label keeps up with the clock. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  return formatDate(iso);
}

function span(ms: number): string {
  const h = Math.round(Math.abs(ms) / 3_600_000);
  if (h < 1) return 'under an hour';
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} days`;
}

/**
 * "Due in 2 days" / "Overdue by 5 h" for open requests; resolution time for closed ones.
 * In components pass `now` from useNow(), so the label keeps up with the clock.
 */
export function dueLabel(
  slaDueAt: string,
  status: string,
  resolvedAt?: string | null,
  createdAt?: string,
  now: number = Date.now(),
): { text: string; tone: 'danger' | 'warning' | 'muted' | 'default' } {
  if (['RESOLVED', 'CLOSED', 'REJECTED'].includes(status)) {
    if (resolvedAt && createdAt)
      return {
        text: `Closed in ${span(new Date(resolvedAt).getTime() - new Date(createdAt).getTime())}`,
        tone: 'muted',
      };
    return { text: 'Closed', tone: 'muted' };
  }
  const diff = new Date(slaDueAt).getTime() - now;
  if (diff < 0) return { text: `Overdue by ${span(diff)}`, tone: 'danger' };
  if (diff < 24 * 3_600_000) return { text: `Due in ${span(diff)}`, tone: 'warning' };
  return { text: `Due in ${span(diff)}`, tone: 'default' };
}

export function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y!, m! - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', ...(m === 1 ? { year: '2-digit' } : {}) });
}

/**
 * `yyyy-mm-dd` for `<input type="date">` in the browser's local time zone.
 * (`toISOString()` is UTC, which is still "yesterday" in India until 05:30 IST.)
 */
export function localDateInput(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Today's local date for `<input type="date">` defaults and `max=` limits. */
export const todayInput = () => localDateInput();
