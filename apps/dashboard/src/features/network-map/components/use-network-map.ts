'use client';

import { useCallback, useMemo, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import type {
  FarmerLookupResult,
  MapCityNode,
  MapDistrictNode,
  MapFarmerFeature,
  MapFeaturesResponse,
  MapStateSummary,
  StateCode,
} from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { canWrite, useApi, useApiMutation, useSession } from '@/core/api/queries';
import {
  clampZoom,
  computeStateBoundsTransform,
  useIndiaStatesGeo,
  type ZoomTransform,
} from '@/shared/components/map/geo-states';
import {
  DEFAULT_MAP_LAYERS,
  MAP_HEIGHT,
  MAP_MAX_ZOOM,
  MAP_WIDTH,
  type BasemapMode,
  type DistributionTab,
  type NetworkLayers,
} from './network-map-constants';

export function useNetworkMap() {
  const { data: user } = useSession();
  const { fc } = useIndiaStatesGeo();

  const [transform, setTransform] = useState<ZoomTransform>({ k: 3.1, x: -1010, y: -600 });
  const [basemap, setBasemap] = useState<BasemapMode>('auto');
  const [layers, setLayers] = useState<NetworkLayers>(DEFAULT_MAP_LAYERS);
  const [showLayerMenu, setShowLayerMenu] = useState(false);

  const [stateCode, setStateCode] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [segment, setSegment] = useState('');
  const [crop, setCrop] = useState('');
  const [status, setStatus] = useState('');

  const [selectedFarmer, setSelectedFarmer] = useState<MapFarmerFeature | null>(null);
  const [focusedDistrict, setFocusedDistrict] = useState<MapDistrictNode | null>(null);
  const [focusedCity, setFocusedCity] = useState<MapCityNode | null>(null);
  const [distTab, setDistTab] = useState<DistributionTab>('districts');

  const [phoneSearch, setPhoneSearch] = useState('');
  const [lookupResult, setLookupResult] = useState<FarmerLookupResult | null>(null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [shareLinkInfo, setShareLinkInfo] = useState<{ name: string; sharePath: string } | null>(
    null,
  );

  const effectiveBasemap = basemap === 'auto' ? (transform.k >= 7 ? 'satellite' : 'road') : basemap;

  const projection = useMemo(
    () =>
      fc
        ? geoMercator().fitExtent(
            [
              [24, 24],
              [MAP_WIDTH - 24, MAP_HEIGHT - 24],
            ],
            fc,
          )
        : null,
    [fc],
  );
  const path = useMemo(() => (projection ? geoPath(projection) : null), [projection]);

  const bbox = useMemo(() => {
    if (!projection?.invert) {
      return {
        minLat: 19,
        minLng: 79,
        maxLat: 29,
        maxLng: 90,
        zoom: Math.round(transform.k * 2.5),
      };
    }
    const tl = projection.invert([
      (0 - transform.x) / transform.k,
      (0 - transform.y) / transform.k,
    ]) ?? [68, 37];
    const br = projection.invert([
      (MAP_WIDTH - transform.x) / transform.k,
      (MAP_HEIGHT - transform.y) / transform.k,
    ]) ?? [98, 6];
    return {
      minLat: Number(Math.max(6, Math.min(tl[1], br[1]) - 1).toFixed(4)),
      maxLat: Number(Math.min(38, Math.max(tl[1], br[1]) + 1).toFixed(4)),
      minLng: Number(Math.max(68, Math.min(tl[0], br[0]) - 1).toFixed(4)),
      maxLng: Number(Math.min(98, Math.max(tl[0], br[0]) + 1).toFixed(4)),
      zoom: Math.min(20, Math.max(5, Math.round(5 + Math.log2(transform.k) * 3))),
    };
  }, [projection, transform]);

  const { data: features, isFetching } = useApi<MapFeaturesResponse>(
    [
      'map-features',
      bbox.minLat,
      bbox.maxLat,
      bbox.minLng,
      bbox.maxLng,
      bbox.zoom,
      stateCode,
      district,
      city,
      segment,
      crop,
      status,
    ],
    `/map/features${qs({ ...bbox, stateCode, district, city, segment, crop, status })}`,
    { placeholderData: (p) => p },
  );

  const flyToLatLng = useCallback(
    (lat: number, lng: number, targetZoom = 7.5) => {
      if (!projection) return;
      const xy = projection([lng, lat]);
      if (!xy) return;
      const k = clampZoom(targetZoom, 1, MAP_MAX_ZOOM);
      setTransform({ k, x: MAP_WIDTH / 2 - xy[0] * k, y: MAP_HEIGHT / 2 - xy[1] * k });
    },
    [projection],
  );

  const fitToStates = useCallback(
    (codes: readonly StateCode[]) => {
      if (!fc || !path) return;
      const next = computeStateBoundsTransform(
        fc,
        path,
        codes,
        MAP_WIDTH,
        MAP_HEIGHT,
        MAP_MAX_ZOOM,
        0.84,
      );
      if (next) setTransform(next);
    },
    [fc, path],
  );

  const fitAllIndia = useCallback(() => {
    setTransform({ k: 1, x: 0, y: 0 });
  }, []);

  const zoomAt = useCallback((factor: number, cx = MAP_WIDTH / 2, cy = MAP_HEIGHT / 2) => {
    setTransform((p) => {
      const k = clampZoom(p.k * factor, 1, MAP_MAX_ZOOM);
      return { k, x: cx - (cx - p.x) * (k / p.k), y: cy - (cy - p.y) * (k / p.k) };
    });
  }, []);

  const runPhoneLookup = useApiMutation(
    (phone: string) => api.get<FarmerLookupResult>(`/farmers/lookup${qs({ phone })}`),
    {
      onSuccess: (res) => {
        setLookupErr(null);
        setLookupResult(res);
        const first = res.matches[0];
        if (first && first.latitude != null && first.longitude != null) {
          flyToLatLng(first.latitude, first.longitude, 11);
          const hit = features?.farmers.find((f) => f.id === first.id);
          if (hit) setSelectedFarmer(hit);
        }
      },
      onError: (err) => {
        setLookupErr(err.message);
        return true;
      },
    },
  );

  const askShareLink = useApiMutation(
    ({ id }: { id: string; name: string }) =>
      api.post<{ token: string; sharePath: string }>(`/farmers/${id}/location-requests`, {
        type: 'FARM',
        channel: 'WHATSAPP',
      }),
    {
      success: 'Share-location link created (72h single-use)',
      onSuccess: (res) => {
        setShareLinkInfo({
          name: lookupResult?.matches[0]?.firstName ?? 'Farmer',
          sharePath: res.sharePath,
        });
      },
    },
  );

  const stateSummaryByCode = useMemo(() => {
    const map = new Map<StateCode, MapStateSummary>();
    for (const s of features?.stateSummaries ?? []) map.set(s.stateCode, s);
    return map;
  }, [features?.stateSummaries]);

  const districtOptions = useMemo(() => {
    const names = Array.from(new Set((features?.districts ?? []).map((d) => d.name))).sort();
    return names.map((n) => ({ value: n, label: n }));
  }, [features?.districts]);

  const cityOptions = useMemo(() => {
    const names = Array.from(new Set((features?.cities ?? []).map((c) => c.name))).sort();
    return names.map((n) => ({ value: n, label: n }));
  }, [features?.cities]);

  const selectDistrict = useCallback(
    (d: MapDistrictNode) => {
      setFocusedCity(null);
      setSelectedFarmer(null);
      setFocusedDistrict(d);
      setStateCode(d.stateCode);
      setDistrict(d.name);
      setCity('');
      flyToLatLng(d.centroidLat, d.centroidLng, 6.8);
    },
    [flyToLatLng],
  );

  const selectCity = useCallback(
    (c: MapCityNode) => {
      setFocusedDistrict(null);
      setSelectedFarmer(null);
      setFocusedCity(c);
      setStateCode(c.stateCode);
      setDistrict(c.district);
      setCity(c.name);
      flyToLatLng(c.latitude, c.longitude, 9.5);
    },
    [flyToLatLng],
  );

  const clearGeoFilters = useCallback(() => {
    setStateCode('');
    setDistrict('');
    setCity('');
    setSegment('');
    setCrop('');
    setStatus('');
    setFocusedDistrict(null);
    setFocusedCity(null);
  }, []);

  return {
    fc,
    projection,
    path,
    features,
    isFetching,
    writer: canWrite(user),
    transform,
    setTransform,
    basemap,
    setBasemap,
    effectiveBasemap,
    layers,
    setLayers,
    showLayerMenu,
    setShowLayerMenu,
    stateCode,
    setStateCode,
    district,
    setDistrict,
    city,
    setCity,
    segment,
    setSegment,
    crop,
    setCrop,
    status,
    setStatus,
    selectedFarmer,
    setSelectedFarmer,
    focusedDistrict,
    setFocusedDistrict,
    focusedCity,
    setFocusedCity,
    distTab,
    setDistTab,
    phoneSearch,
    setPhoneSearch,
    lookupResult,
    setLookupResult,
    lookupErr,
    shareLinkInfo,
    runPhoneLookup,
    askShareLink,
    stateSummaryByCode,
    districtOptions,
    cityOptions,
    flyToLatLng,
    fitToStates,
    fitAllIndia,
    zoomAt,
    selectDistrict,
    selectCity,
    clearGeoFilters,
  };
}

export type NetworkMapState = ReturnType<typeof useNetworkMap>;
