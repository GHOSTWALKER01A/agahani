'use client';

import { FPO_QUALITY_BANDS } from '@agahani/shared';
import { cn } from '@/core/utils/cn';
import { NetworkMapCanvas } from './network-map-canvas';
import { NetworkMapControls } from './network-map-controls';
import { NetworkFeatureInspector, RegionalDistributionMatrix } from './network-map-inspector';
import { useNetworkMap } from './use-network-map';

/** Interactive national/regional operations network map: farmers, parcels, FPOs, stores, mandis and distribution atlas. */
export function NetworkMap() {
  const m = useNetworkMap();
  const hasInspector = Boolean(m.selectedFarmer || m.focusedDistrict || m.focusedCity);

  return (
    <div className="space-y-4">
      <NetworkMapControls m={m} />

      <div className={cn('grid gap-4', hasInspector ? 'xl:grid-cols-[minmax(0,1fr)_350px]' : '')}>
        <NetworkMapCanvas m={m} />
        <NetworkFeatureInspector m={m} />
      </div>

      <RegionalDistributionMatrix m={m} />

      <span className="sr-only">{FPO_QUALITY_BANDS.join(',')}</span>
    </div>
  );
}
