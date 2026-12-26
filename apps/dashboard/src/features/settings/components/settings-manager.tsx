'use client';

import { useState } from 'react';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Segmented } from '@/shared/components/ui/segmented';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { PanelSkeleton } from '@/shared/components/ui/skeletons';
import { isAdmin, useSession } from '@/core/api/queries';
import { DevicesTab } from './devices-tab';
import { GeoSettingsTab } from './geo-settings-tab';
import { QualitySettingsTab } from './quality-settings-tab';
import { ScoringSettingsTab } from './scoring-settings-tab';

/** LGD geography, mandis, NABL lab register, FSSAI limits, messaging costs and AI audit settings. */
export function SettingsManager() {
  const { data: user } = useSession();
  const admin = isAdmin(user);
  const [tab, setTab] = useState<'geo' | 'quality' | 'scoring' | 'devices'>('geo');

  return (
    <>
      <PageHeader
        title="Settings & registers"
        description="LGD geography, mandis, NABL lab register, FSSAI limits, messaging costs, loyalty weights, AI audit log & your signed-in devices."
      />

      <div className="mb-5">
        <Segmented
          label="Settings section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'geo', label: 'Regions, mandis & hubs' },
            { value: 'quality', label: 'NABL labs & FSSAI limits' },
            { value: 'scoring', label: 'Weights, rates & AI governance' },
            { value: 'devices', label: 'Your devices' },
          ]}
        />
      </div>

      {/* Each tab reads its own data, so it loads and fails on its own. */}
      {tab === 'geo' && (
        <QueryBoundary variant="panel" fallback={<TwoPanelSkeleton />}>
          <GeoSettingsTab admin={admin} />
        </QueryBoundary>
      )}
      {tab === 'quality' && (
        <QueryBoundary variant="panel" fallback={<TwoPanelSkeleton />}>
          <QualitySettingsTab admin={admin} />
        </QueryBoundary>
      )}
      {tab === 'scoring' && (
        <QueryBoundary variant="panel" fallback={<TwoPanelSkeleton />}>
          <ScoringSettingsTab admin={admin} />
        </QueryBoundary>
      )}
      {tab === 'devices' && (
        <QueryBoundary variant="panel" fallback={<PanelSkeleton lines={4} />}>
          <DevicesTab />
        </QueryBoundary>
      )}
    </>
  );
}

/** The register tabs are two-column pairs of panels. */
function TwoPanelSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <PanelSkeleton lines={6} />
      <PanelSkeleton lines={6} />
    </div>
  );
}
