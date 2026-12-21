import { queryOptions, useQuery } from '@tanstack/react-query';
import type {
  BatchGenealogyResult,
  MarketBoardRow,
  Paginated,
  PriceHistoryPoint,
  ProductItem,
  ResourceTypeItem,
  StockBalanceItem,
  StockMovementItem,
} from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { resourceKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export interface ResourceTypesResponse {
  items: ResourceTypeItem[];
  summary: {
    typeCount: number;
    stockValueInr: number;
    shortfallTypes: number;
    outOfStock: number;
    critical: number;
  };
}

export const resourceQueries = {
  products: () =>
    queryOptions({
      queryKey: resourceKeys.products(),
      queryFn: ({ signal }) => api.get<ProductItem[]>('/resources/products', { signal }),
      staleTime: 5 * 60_000,
    }),
  types: (params: Params = {}) =>
    queryOptions({
      queryKey: resourceKeys.types(params),
      queryFn: ({ signal }) =>
        api.get<ResourceTypesResponse>(`/resources/types${qs({ pageSize: 200, ...params })}`, {
          signal,
        }),
    }),
  marketBoard: () =>
    queryOptions({
      queryKey: resourceKeys.marketBoard(),
      queryFn: ({ signal }) => api.get<MarketBoardRow[]>('/resources/market-board', { signal }),
    }),
  movements: (params: Params) =>
    queryOptions({
      queryKey: resourceKeys.movements(params),
      queryFn: ({ signal }) =>
        api.get<Paginated<StockMovementItem>>(`/resources/movements${qs(params)}`, { signal }),
    }),
  /** `storeId` '' means every store. */
  balances: (storeId: string) =>
    queryOptions({
      queryKey: resourceKeys.balances(storeId),
      queryFn: ({ signal }) =>
        api.get<StockBalanceItem[]>(`/resources/balances${qs({ storeId })}`, { signal }),
    }),
  priceHistory: (typeId: string) =>
    queryOptions({
      queryKey: resourceKeys.priceHistory(typeId),
      queryFn: ({ signal }) =>
        api.get<PriceHistoryPoint[]>(`/resources/types/${typeId}/price-history?days=90`, {
          signal,
        }),
    }),
  batchTrace: (code: string) =>
    queryOptions({
      queryKey: resourceKeys.batchTrace(code),
      queryFn: ({ signal }) =>
        api.get<BatchGenealogyResult>(`/resources/batches/${encodeURIComponent(code)}/trace`, {
          signal,
        }),
    }),
};

export const useProducts = () => useQuery(resourceQueries.products());
export const useResourceTypes = (params: Params = {}) => useQuery(resourceQueries.types(params));
