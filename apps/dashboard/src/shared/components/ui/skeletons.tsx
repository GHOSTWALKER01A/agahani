import { cn } from '@/core/utils/cn';

export function StatBandSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className={cn(
        'grid animate-pulse gap-3 rounded-lg border border-ink-200 bg-white p-4 sm:grid-cols-2',
        count >= 6 ? 'xl:grid-cols-6' : 'xl:grid-cols-4',
      )}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-3 w-24 rounded bg-ink-100" />
          <div className="h-7 w-20 rounded bg-ink-200" />
          <div className="h-3 w-32 rounded bg-ink-100" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="animate-pulse overflow-hidden rounded-lg border border-ink-200 bg-white">
      <div className="border-b border-ink-100 bg-ink-50 px-4 py-3">
        <div className="h-4 w-48 rounded bg-ink-200" />
      </div>
      <div className="divide-y divide-ink-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div className="h-4 w-40 rounded bg-ink-100" />
            <div className="h-4 w-28 rounded bg-ink-100" />
            <div className="h-4 w-20 rounded bg-ink-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** One card-sized section of a screen (a profile panel, a chart, a side widget). */
export function PanelSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div
      className="animate-pulse space-y-3 rounded-lg border border-ink-200 bg-white p-5"
      role="status"
      aria-label="Loading"
    >
      <div className="h-5 w-40 rounded bg-ink-200" />
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-4 rounded bg-ink-100" style={{ width: `${90 - i * 12}%` }} />
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading view">
      <div className="animate-pulse space-y-2">
        <div className="h-8 w-56 rounded bg-ink-200" />
        <div className="h-4 w-96 max-w-full rounded bg-ink-100" />
      </div>
      <StatBandSkeleton />
      <TableSkeleton />
    </div>
  );
}
