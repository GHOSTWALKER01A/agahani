'use client';

import { useState } from 'react';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Segmented } from '@/shared/components/ui/segmented';
import { isAdmin, useSession } from '@/core/api/queries';
import { GeoSettingsTab } from './geo-settings-tab';
import { QualitySettingsTab } from './quality-settings-tab';
import { ScoringSettingsTab } from './scoring-settings-tab';
import { referenceQueries } from '@/features/settings/api/reference.queries';
import { useQuery } from '@tanstack/react-query';

/** LGD geography, mandis, NABL lab register, FSSAI limits, messaging costs and AI audit settings. */
export function SettingsManager() {
  const { data: user } = useSession();
  const admin = isAdmin(user);
  const [tab, setTab] = useState<'geo' | 'quality' | 'scoring'>('geo');
  const { data: settings } = useQuery(referenceQueries.settings());

  return (
    <>
      <PageHeader
        title="Settings & registers"
        description="LGD geography, mandis, NABL lab register, FSSAI limits, messaging costs, loyalty weights & AI audit log."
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
          ]}
        />
      </div>

      {tab === 'geo' && <GeoSettingsTab admin={admin} />}
      {tab === 'quality' && <QualitySettingsTab admin={admin} />}
      {tab === 'scoring' && settings && <ScoringSettingsTab settings={settings} admin={admin} />}
    </>
  );
}
