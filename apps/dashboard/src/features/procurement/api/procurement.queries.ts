import { queryOptions } from '@tanstack/react-query';
import type { Paginated, ProcurementLotItem } from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { procurementKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export const procurementQueries = {
  lots: (params: Params) =>
    queryOptions({
      queryKey: procurementKeys.lots(params),
      queryFn: ({ signal }) =>
        api.get<Paginated<ProcurementLotItem>>(`/procurement/lots${qs(params)}`, { signal }),
    }),
};
