/**
 * Canonical TanStack Query keys for every dashboard domain.
 *
 * Keys are hierarchical: each starts with its domain's `all`, and per-record keys nest under
 * `detail(id)`. Invalidating a prefix refreshes everything below it, e.g. `farmerKeys.detail(id)`
 * also refreshes that farmer's insights, locations and parcels.
 *
 * This module has no imports on purpose: the domain query factories (features/<domain>/api) and
 * the cross-domain invalidation sets (./invalidation) all depend on it, never on each other, so
 * there are no import cycles.
 */

type Params = Readonly<Record<string, unknown>>;

export const sessionKeys = {
  all: ['session'] as const,
  me: () => [...sessionKeys.all, 'me'] as const,
  devices: () => [...sessionKeys.all, 'devices'] as const,
  options: () => [...sessionKeys.all, 'options'] as const,
};

export const farmerKeys = {
  all: ['farmers'] as const,
  lists: () => [...farmerKeys.all, 'list'] as const,
  list: (params: Params) => [...farmerKeys.lists(), params] as const,
  detail: (id: string) => [...farmerKeys.all, 'detail', id] as const,
  insights: (id: string) => [...farmerKeys.detail(id), 'insights'] as const,
  locations: (id: string) => [...farmerKeys.detail(id), 'locations'] as const,
  parcels: (id: string) => [...farmerKeys.detail(id), 'parcels'] as const,
  picker: (search: string) => [...farmerKeys.all, 'picker', search] as const,
};

export const fpoKeys = {
  all: ['fpos'] as const,
  lists: () => [...fpoKeys.all, 'list'] as const,
  list: (params: Params) => [...fpoKeys.lists(), params] as const,
  detail: (id: string) => [...fpoKeys.all, 'detail', id] as const,
  quality: (id: string) => [...fpoKeys.detail(id), 'quality'] as const,
  picker: (search: string) => [...fpoKeys.all, 'picker', search] as const,
};

export const requestKeys = {
  all: ['requests'] as const,
  lists: () => [...requestKeys.all, 'list'] as const,
  list: (params: Params) => [...requestKeys.lists(), params] as const,
  detail: (id: string) => [...requestKeys.all, 'detail', id] as const,
  counts: () => [...requestKeys.all, 'counts'] as const,
};

export const assistanceKeys = {
  all: ['assistance'] as const,
  lists: () => [...assistanceKeys.all, 'list'] as const,
  list: (params: Params) => [...assistanceKeys.lists(), params] as const,
  summary: (filters: Params) => [...assistanceKeys.all, 'summary', filters] as const,
  detail: (id: string) => [...assistanceKeys.all, 'detail', id] as const,
};

export const resourceKeys = {
  all: ['resources'] as const,
  products: () => [...resourceKeys.all, 'products'] as const,
  types: (params: Params) => [...resourceKeys.all, 'types', params] as const,
  marketBoard: () => [...resourceKeys.all, 'market-board'] as const,
  movements: (params: Params) => [...resourceKeys.all, 'movements', params] as const,
  balancesAll: () => [...resourceKeys.all, 'balances'] as const,
  balances: (storeId: string) => [...resourceKeys.balancesAll(), storeId] as const,
  priceHistory: (typeId: string) => [...resourceKeys.all, 'price-history', typeId] as const,
  batchTraces: () => [...resourceKeys.all, 'batch-trace'] as const,
  batchTrace: (code: string) => [...resourceKeys.batchTraces(), code] as const,
};

export const procurementKeys = {
  all: ['procurement'] as const,
  lots: (params: Params) => [...procurementKeys.all, 'lots', params] as const,
};

export const broadcastKeys = {
  all: ['broadcasts'] as const,
  lists: () => [...broadcastKeys.all, 'list'] as const,
  list: (page: number) => [...broadcastKeys.lists(), page] as const,
  recipients: (id: string) => [...broadcastKeys.all, 'recipients', id] as const,
  inbound: () => [...broadcastKeys.all, 'inbound'] as const,
  preview: (body: Params) => [...broadcastKeys.all, 'preview', body] as const,
};

export const leadKeys = {
  all: ['leads'] as const,
  lists: () => [...leadKeys.all, 'list'] as const,
  list: (params: Params) => [...leadKeys.lists(), params] as const,
  analytics: () => [...leadKeys.all, 'analytics'] as const,
  syncStatus: () => [...leadKeys.all, 'sync-status'] as const,
};

/** How one farmer or customer may be called or messaged. */
export const contactKeys = {
  all: ['contact'] as const,
  options: (party: string, id: string) => [...contactKeys.all, 'options', party, id] as const,
};

/** Public website content managed from the dashboard. */
export const siteContentKeys = {
  all: ['site-content'] as const,
  deliveryZones: () => [...siteContentKeys.all, 'delivery-zones'] as const,
  labReports: () => [...siteContentKeys.all, 'lab-reports'] as const,
  reviews: () => [...siteContentKeys.all, 'reviews'] as const,
  stories: () => [...siteContentKeys.all, 'stories'] as const,
};

export const storeKeys = {
  all: ['stores'] as const,
  lists: () => [...storeKeys.all, 'list'] as const,
  list: (params: Params) => [...storeKeys.lists(), params] as const,
  lookup: () => [...storeKeys.all, 'lookup'] as const,
};

export const userKeys = {
  all: ['users'] as const,
  list: () => [...userKeys.all, 'list'] as const,
  assignable: () => [...userKeys.all, 'assignable'] as const,
};

/** Reference data and configuration (settings screens, lookups). */
export const referenceKeys = {
  all: ['reference'] as const,
  labs: () => [...referenceKeys.all, 'labs'] as const,
  regions: (level: string) => [...referenceKeys.all, 'regions', level] as const,
  mandis: () => [...referenceKeys.all, 'mandis'] as const,
  collectionPoints: () => [...referenceKeys.all, 'collection-points'] as const,
  qualityLimits: () => [...referenceKeys.all, 'quality-limits'] as const,
  settings: () => [...referenceKeys.all, 'settings'] as const,
  geoIndiaStates: () => [...referenceKeys.all, 'geo', 'india-states'] as const,
};

export const dashboardKeys = {
  all: ['dashboard'] as const,
  overview: () => [...dashboardKeys.all, 'overview'] as const,
  workspace: () => [...dashboardKeys.all, 'workspace'] as const,
};

export const insightKeys = {
  all: ['insights'] as const,
  segments: () => [...insightKeys.all, 'segments'] as const,
  whereNextAll: () => [...insightKeys.all, 'where-next'] as const,
  whereNextMode: (mode: string) => [...insightKeys.whereNextAll(), mode] as const,
  whereNext: (mode: string, scenarioId: string) =>
    [...insightKeys.whereNextMode(mode), scenarioId] as const,
};

export const mapKeys = {
  all: ['map'] as const,
  features: (params: Params) => [...mapKeys.all, 'features', params] as const,
};

/** Every domain's root key, for the prefix test (every invalidation must hit a real key). */
export const ALL_ROOTS = [
  sessionKeys.all,
  farmerKeys.all,
  fpoKeys.all,
  requestKeys.all,
  assistanceKeys.all,
  resourceKeys.all,
  procurementKeys.all,
  broadcastKeys.all,
  leadKeys.all,
  contactKeys.all,
  siteContentKeys.all,
  storeKeys.all,
  userKeys.all,
  referenceKeys.all,
  dashboardKeys.all,
  insightKeys.all,
  mapKeys.all,
] as const;
