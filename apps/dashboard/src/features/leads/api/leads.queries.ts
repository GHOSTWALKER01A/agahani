import { queryOptions } from '@tanstack/react-query';
import type {
  DeliveryZoneItem,
  LeadAnalytics,
  LeadItem,
  LeadSyncStatusPayload,
  Paginated,
  PublicFarmerStory,
  PublicLabReport,
  PublicReview,
  PublicReviewSummary,
} from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { leadKeys, siteContentKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export const leadQueries = {
  list: (params: Params) =>
    queryOptions({
      queryKey: leadKeys.list(params),
      queryFn: ({ signal }) => api.get<Paginated<LeadItem>>(`/leads${qs(params)}`, { signal }),
    }),
  analytics: () =>
    queryOptions({
      queryKey: leadKeys.analytics(),
      queryFn: ({ signal }) => api.get<LeadAnalytics>('/leads/analytics', { signal }),
    }),
  syncStatus: () =>
    queryOptions({
      queryKey: leadKeys.syncStatus(),
      queryFn: ({ signal }) => api.get<LeadSyncStatusPayload>('/leads/sync/status', { signal }),
    }),
};

/** Public website content, read through the same /public endpoints the website uses. */
export const siteContentQueries = {
  deliveryZones: () =>
    queryOptions({
      queryKey: siteContentKeys.deliveryZones(),
      queryFn: ({ signal }) => api.get<DeliveryZoneItem[]>('/public/delivery-zones', { signal }),
    }),
  labReports: () =>
    queryOptions({
      queryKey: siteContentKeys.labReports(),
      queryFn: ({ signal }) => api.get<PublicLabReport[]>('/public/lab-reports', { signal }),
    }),
  reviews: () =>
    queryOptions({
      queryKey: siteContentKeys.reviews(),
      queryFn: ({ signal }) =>
        api.get<{ summary: PublicReviewSummary; items: PublicReview[] }>('/public/reviews', {
          signal,
        }),
    }),
  stories: () =>
    queryOptions({
      queryKey: siteContentKeys.stories(),
      queryFn: ({ signal }) => api.get<PublicFarmerStory[]>('/public/farmers', { signal }),
    }),
};
