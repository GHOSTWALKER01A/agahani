import type { QueryKey } from '@tanstack/react-query';
import {
  assistanceKeys,
  broadcastKeys,
  contactKeys,
  dashboardKeys,
  farmerKeys,
  fpoKeys,
  insightKeys,
  leadKeys,
  mapKeys,
  procurementKeys,
  referenceKeys,
  requestKeys,
  resourceKeys,
  sessionKeys,
  siteContentKeys,
  storeKeys,
  userKeys,
} from './query-keys';

/**
 * What each kind of write makes stale, across domains. A mutation passes one of these as its
 * `invalidate` list, so a change refreshes every screen that shows the data it touched (lists,
 * detail views, the map and the overview), not only the screen it was made from.
 *
 * Only active queries refetch on invalidation; the rest are marked stale and refetch when shown.
 */
export const writes = {
  /** Create, edit, archive or bulk-import farmers: FPO member counts, map dots, scores. */
  farmer: (): QueryKey[] => [
    farmerKeys.all,
    fpoKeys.all,
    dashboardKeys.all,
    mapKeys.all,
    insightKeys.all,
  ],
  /** Erasing a farmer's personal data also changes names shown on requests and assistance. */
  farmerErase: (): QueryKey[] => [
    ...writes.farmer(),
    requestKeys.all,
    assistanceKeys.all,
    leadKeys.all,
  ],
  /** A captured GPS location or a mapped parcel: the farmer's detail and the map. */
  farmerLand: (farmerId: string): QueryKey[] => [farmerKeys.detail(farmerId), mapKeys.all],

  /** Create, edit, archive or bulk-import FPOs: farmer profiles show their FPO, the map too. */
  fpo: (): QueryKey[] => [
    fpoKeys.all,
    farmerKeys.all,
    dashboardKeys.all,
    mapKeys.all,
    insightKeys.all,
  ],
  /** Lab documents and reviews change the FPO's quality band (lists, detail, map colours). */
  fpoQuality: (fpoId: string): QueryKey[] => [fpoKeys.detail(fpoId), fpoKeys.lists(), mapKeys.all],

  /** Requests appear on farmer/FPO profiles and drive the overview's counts. */
  request: (): QueryKey[] => [requestKeys.all, farmerKeys.all, fpoKeys.all, dashboardKeys.all],

  /** Assistance shows on the linked request, both profiles, loyalty scores and the overview. */
  assistance: (): QueryKey[] => [
    assistanceKeys.all,
    requestKeys.all,
    farmerKeys.all,
    fpoKeys.all,
    dashboardKeys.all,
    insightKeys.all,
  ],

  /** Products, resource types, stock movements and transfers. */
  resources: (): QueryKey[] => [resourceKeys.all, dashboardKeys.all],
  /** Market prices: the board, each type's price history and the overview. */
  prices: (): QueryKey[] => [resourceKeys.all, dashboardKeys.all],

  /** A lot credits stock, creates a batch, may log a premium (assistance) and feeds scores. */
  procurement: (): QueryKey[] => [
    procurementKeys.all,
    resourceKeys.all,
    assistanceKeys.all,
    farmerKeys.all,
    dashboardKeys.all,
  ],

  broadcast: (): QueryKey[] => [broadcastKeys.all, dashboardKeys.all],

  lead: (): QueryKey[] => [leadKeys.all, dashboardKeys.all],
  /** One-to-one calls and messages appear in the overview's activity feed and as recent contact. */
  contact: (): QueryKey[] => [contactKeys.all, dashboardKeys.all],

  deliveryZones: (): QueryKey[] => [siteContentKeys.deliveryZones(), mapKeys.all],
  /** Lab reports are linked to batches, so batch traces change too. */
  labReports: (): QueryKey[] => [siteContentKeys.labReports(), resourceKeys.batchTraces()],
  reviews: (): QueryKey[] => [siteContentKeys.reviews(), siteContentKeys.stories()],

  /** Stores appear on the map, in stock balances and on the overview. */
  store: (): QueryKey[] => [storeKeys.all, resourceKeys.all, mapKeys.all, dashboardKeys.all],

  users: (): QueryKey[] => [userKeys.all],
  /** Signing out one of your own devices. */
  devices: (): QueryKey[] => [sessionKeys.devices()],

  /** Regions/LGD codes and mandis are shown on farmer and FPO records and the map. */
  geography: (): QueryKey[] => [referenceKeys.all, farmerKeys.all, fpoKeys.all, mapKeys.all],
  /** Labs and quality limits feed FPO quality bands. */
  quality: (): QueryKey[] => [referenceKeys.all, fpoKeys.all],
  /** Loyalty weights and quality penalties change farmer scores, FPO bands and insights. */
  settings: (): QueryKey[] => [
    referenceKeys.settings(),
    farmerKeys.all,
    fpoKeys.all,
    mapKeys.all,
    insightKeys.all,
  ],

  /** Saving a scenario for one mode changes that mode's ranking for every scenario. */
  whereNext: (mode: string): QueryKey[] => [insightKeys.whereNextMode(mode)],
};
