import { queryOptions } from '@tanstack/react-query';
import type {
  CollectionPointItem,
  DashboardSettingsData,
  LabRegisterItem,
  MandiItem,
  QualityLimitItem,
  RegionItem,
} from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { referenceKeys } from '@/core/api/query-keys';

export const referenceQueries = {
  labs: () =>
    queryOptions({
      queryKey: referenceKeys.labs(),
      queryFn: ({ signal }) => api.get<LabRegisterItem[]>('/labs', { signal }),
    }),
  regions: (level: string) =>
    queryOptions({
      queryKey: referenceKeys.regions(level),
      queryFn: ({ signal }) => api.get<RegionItem[]>(`/regions${qs({ level })}`, { signal }),
    }),
  mandis: () =>
    queryOptions({
      queryKey: referenceKeys.mandis(),
      queryFn: ({ signal }) => api.get<MandiItem[]>('/mandis', { signal }),
    }),
  collectionPoints: () =>
    queryOptions({
      queryKey: referenceKeys.collectionPoints(),
      queryFn: ({ signal }) => api.get<CollectionPointItem[]>('/collection-points', { signal }),
    }),
  qualityLimits: () =>
    queryOptions({
      queryKey: referenceKeys.qualityLimits(),
      queryFn: ({ signal }) => api.get<QualityLimitItem[]>('/quality-limits', { signal }),
    }),
  settings: () =>
    queryOptions({
      queryKey: referenceKeys.settings(),
      queryFn: ({ signal }) => api.get<DashboardSettingsData>('/settings', { signal }),
    }),
};
