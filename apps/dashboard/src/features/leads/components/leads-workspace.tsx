'use client';

import { PageHeader } from '@/shared/components/layout/page-header';
import { Segmented } from '@/shared/components/ui/segmented';
import { PanelSkeleton, TableSkeleton } from '@/shared/components/ui/skeletons';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { canWrite, isAdmin, useSession } from '@/core/api/queries';
import { useUrlFilters } from '@/core/router/url-state';
import { LEAD_OPS_DEFAULTS, LeadsTab } from './leads-tab';
import { DeliveryZonesTab } from './delivery-zones-tab';
import { LabReportsTab } from './lab-reports-tab';
import { ReviewsStoriesTab } from './reviews-stories-tab';

/** Public website & lead ops workspace: household leads, delivery zones, NABL lab reports and reviews. */
export function LeadsWorkspace() {
  const { data: user } = useSession();
  const [f, set, { applied, isPending }] = useUrlFilters(LEAD_OPS_DEFAULTS);
  const writer = canWrite(user);
  const admin = isAdmin(user);

  return (
    <>
      <PageHeader
        title="Leads & Website Ops"
        description="Manage agahani.in household waitlist & order leads, serviceable pincode zones, NABL lab reports, customer reviews, and farmer stories."
      />

      <div className="mb-5">
        <Segmented
          label="Public Ops Tab"
          value={f.tab}
          onChange={(tab) => set({ tab, page: '1' })}
          options={[
            { value: 'leads', label: 'Household leads' },
            { value: 'zones', label: 'Delivery zones' },
            { value: 'labs', label: 'NABL lab reports' },
            { value: 'reviews', label: 'Reviews & stories' },
          ]}
        />
      </div>

      {/* Each tab loads, and fails, on its own: switching shows that tab's skeleton. */}
      {f.tab === 'leads' && (
        <QueryBoundary variant="panel" fallback={<LeadsTabSkeleton />}>
          <LeadsTab
            f={f}
            set={set}
            applied={applied}
            isPending={isPending}
            writer={writer}
            admin={admin}
          />
        </QueryBoundary>
      )}
      {f.tab === 'zones' && (
        <QueryBoundary variant="panel" fallback={<TableSkeleton />}>
          <DeliveryZonesTab writer={writer} />
        </QueryBoundary>
      )}
      {f.tab === 'labs' && (
        <QueryBoundary variant="panel" fallback={<TableSkeleton />}>
          <LabReportsTab writer={writer} />
        </QueryBoundary>
      )}
      {f.tab === 'reviews' && (
        <QueryBoundary variant="panel" fallback={<PanelSkeleton lines={6} />}>
          <ReviewsStoriesTab writer={writer} />
        </QueryBoundary>
      )}
    </>
  );
}

function LeadsTabSkeleton() {
  return (
    <div className="space-y-5">
      <PanelSkeleton lines={2} />
      <TableSkeleton />
    </div>
  );
}
