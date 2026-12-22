'use client';

import { useCallback, useMemo, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import type {
  FarmerLookupResult,
  MapCityNode,
  MapDistrictNode,
  MapFarmerFeature,
  MapStateSummary,
  StateCode,
} from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { canWrite, useApiMutation, useSession } from '@/core/api/queries';
import { useDebouncedValue } from '@/core/hooks/use-debounced-value';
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
import { mapQueries } from '@/features/network-map/api/map.queries';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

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

  /** A farmer to select once the features for the region we flew to have arrived. */
  const [pendingFarmerId, setPendingFarmerId] = useState<string | null>(null);

  // Pan/zoom changes the transform on every pointer frame. Only fetch features for a view
  // that has settled, instead of one request per frame.
  const settledKey = useDebouncedValue(`${transform.k}|${transform.x}|${transform.y}`, 250);
  const [settledK, settledX, settledY] = settledKey.split('|').map(Number) as [
    number,
    number,
    number,
  ];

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
    // No request until the state outlines (and so the projection) have loaded.
    if (!projection?.invert) return null;
    const tl = projection.invert([(0 - settledX) / settledK, (0 - settledY) / settledK]) ?? [
      68, 37,
    ];
    const br = projection.invert([
      (MAP_WIDTH - settledX) / settledK,
      (MAP_HEIGHT - settledY) / settledK,
    ]) ?? [98, 6];
    return {
      minLat: Number(Math.max(6, Math.min(tl[1], br[1]) - 1).toFixed(4)),
      maxLat: Number(Math.min(38, Math.max(tl[1], br[1]) + 1).toFixed(4)),
      minLng: Number(Math.max(68, Math.min(tl[0], br[0]) - 1).toFixed(4)),
      maxLng: Number(Math.min(98, Math.max(tl[0], br[0]) + 1).toFixed(4)),
      zoom: Math.min(20, Math.max(5, Math.round(5 + Math.log2(settledK) * 3))),
    };
  }, [projection, settledK, settledX, settledY]);

  const featureParams = bbox ? { ...bbox, stateCode, district, city, segment, crop, status } : null;
  const { data: features, isFetching } = useQuery({
    ...mapQueries.features(featureParams ?? {}),
    enabled: !!featureParams,
    placeholderData: keepPreviousData,
  });

  // Select the farmer we flew to as soon as the new region's features include them.
  if (pendingFarmerId && features) {
    const hit = features.farmers.find((f) => f.id === pendingFarmerId);
    if (hit) {
      setPendingFarmerId(null);
      setSelectedFarmer(hit);
    }
  }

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

  /** Flies to a farmer and selects them once that region's features have loaded. */
  const jumpToFarmer = (id: string, lat: number, lng: number) => {
    flyToLatLng(lat, lng, 11);
    const hit = features?.farmers.find((f) => f.id === id);
    if (hit) {
      setPendingFarmerId(null);
      setSelectedFarmer(hit);
    } else {
      setPendingFarmerId(id);
    }
  };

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
          jumpToFarmer(first.id, first.latitude, first.longitude);
        }
      },
      onError: (err) => {
        setLookupErr(err.message);
        return true;
      },
    },
  );

  const askShareLink = useApiMutation(
    ({ id, name }: { id: string; name: string }) =>
      api
        .post<{ token: string; sharePath: string }>(`/farmers/${id}/location-requests`, {
          type: 'FARM',
          channel: 'WHATSAPP',
        })
        .then((res) => ({ ...res, name })),
    {
      success: 'Share-location link created (72h single-use)',
      onSuccess: (res) => setShareLinkInfo({ name: res.name, sharePath: res.sharePath }),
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
      setPendingFarmerId(null);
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
      setPendingFarmerId(null);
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
    setPendingFarmerId(null);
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
    jumpToFarmer,
    fitToStates,
    fitAllIndia,
    zoomAt,
    selectDistrict,
    selectCity,
    clearGeoFilters,
  };
}

export type NetworkMapState = ReturnType<typeof useNetworkMap>;
