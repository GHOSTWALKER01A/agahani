'use client';

import { useEffect, useState } from 'react';
import type {
  ExtendedFeature,
  ExtendedFeatureCollection,
  GeoGeometryObjects,
  GeoPath,
} from 'd3-geo';
import type { StateCode } from '@agahani/shared';

export type StateFeature = ExtendedFeature<GeoGeometryObjects, { code: StateCode; name: string }>;
export type StatesFC = ExtendedFeatureCollection<StateFeature>;

let geoCache: StatesFC | null = null;

/** Fetches and caches `/geo/india-states.json` across both IndiaMap and NetworkMap views. */
export function useIndiaStatesGeo() {
  const [fc, setFc] = useState<StatesFC | null>(geoCache);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (geoCache) return;
    fetch('/geo/india-states.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: StatesFC) => {
        geoCache = d;
        setFc(d);
      })
      .catch(() => setError(true));
  }, []);

  return { fc, error };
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
