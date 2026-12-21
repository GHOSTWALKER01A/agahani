'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import type {
  ExtendedFeature,
  ExtendedFeatureCollection,
  GeoGeometryObjects,
  GeoPath,
} from 'd3-geo';
import type { StateCode } from '@agahani/shared';
// Relative, not '@/': the unit tests load this file with plain Node, which has no path aliases.
import { referenceKeys } from '../../../core/api/query-keys';

export type StateFeature = ExtendedFeature<GeoGeometryObjects, { code: StateCode; name: string }>;
export type StatesFC = ExtendedFeatureCollection<StateFeature>;

/** The state outlines are a static file shipped with the dashboard, so they never go stale. */
export const indiaStatesQuery = () =>
  queryOptions({
    queryKey: referenceKeys.geoIndiaStates(),
    queryFn: async ({ signal }) => {
      const res = await fetch('/geo/india-states.json', { signal });
      if (!res.ok) throw new Error(`Could not load the map outlines (${res.status})`);
      return (await res.json()) as StatesFC;
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

/** Shares one fetch of `/geo/india-states.json` across the IndiaMap and NetworkMap views. */
export function useIndiaStatesGeo() {
  const { data, isError } = useQuery(indiaStatesQuery());
  return { fc: data ?? null, error: isError };
}

export const clampZoom = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export interface ZoomTransform {
  k: number;
  x: number;
  y: number;
}

/** Computes a SVG pan+zoom transform framing a set of state codes inside viewport `width x height`. */
export function computeStateBoundsTransform(
  fc: StatesFC,
  path: GeoPath,
  codes: readonly StateCode[],
  width: number,
  height: number,
  maxZoom: number,
  paddingFactor = 0.88,
): ZoomTransform | null {
  const feats = fc.features.filter((f) => codes.includes(f.properties.code));
  if (!feats.length) return null;

  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of feats) {
    const [[a, b], [c, d]] = path.bounds(f);
    x0 = Math.min(x0, a);
    y0 = Math.min(y0, b);
    x1 = Math.max(x1, c);
    y1 = Math.max(y1, d);
  }

  const k = clampZoom(paddingFactor / Math.max((x1 - x0) / width, (y1 - y0) / height), 1, maxZoom);
  return {
    k,
    x: width / 2 - ((x0 + x1) / 2) * k,
    y: height / 2 - ((y0 + y1) / 2) * k,
  };
}
