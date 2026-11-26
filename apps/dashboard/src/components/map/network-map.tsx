'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import Link from 'next/link';
import { geoMercator, geoPath, type ExtendedFeature, type ExtendedFeatureCollection, type GeoGeometryObjects } from 'd3-geo';
import {
  AlertTriangle,
  Building2,
  Compass,
  Layers,
  LoaderCircle,
  MapPin,
  Maximize2,
  MessageSquare,
  Minus,
  Phone,
  Plus,
  Satellite,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  FPO_QUALITY_BANDS,
  LOYALTY_SEGMENTS,
  SOURCING_BELT,
  STATE_NAME,
  formatNumber,
  humanize,
  type FarmerLookupMatch,
  type FarmerLookupResult,
  type FpoQualityBand,
  type LoyaltySegment,
  type MapCityNode,
  type MapDistrictNode,
  type MapFarmerFeature,
  type MapFeaturesResponse,
  type MapStateSummary,
  type StateCode,
} from '@agahani/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { api, qs } from '@/lib/api';
import { canWrite, useApi, useApiMutation, useSession } from '@/lib/queries';
import { OPT, STATE_OPTIONS } from '@/lib/options';
import { cn } from '@/lib/cn';

type StateFeature = ExtendedFeature<GeoGeometryObjects, { code: StateCode; name: string }>;
type StatesFC = ExtendedFeatureCollection<StateFeature>;

const W = 820;
const H = 600;
const MAX_ZOOM = 24;

const SEGMENT_COLOUR: Record<LoyaltySegment, string> = {
  CHAMPION: '#1F6F3D',
  RISING: '#2B87D1',
  AT_RISK: '#C2321E',
  OCCASIONAL: '#D97706',
  NEW: '#1F2E5A',
  DORMANT: '#7A716A',
};

const QUALITY_COLOUR: Record<FpoQualityBand, string> = {
  TRUSTED: '#166534',
  GOOD: '#65A30D',
  WATCH: '#D97706',
  HIGH_RISK: '#B91C1C',
  INSUFFICIENT_DATA: '#6B7280',
};

const CITY_KIND_STYLE: Record<MapCityNode['kind'], { label: string; fill: string; stroke: string; badgeTone: 'success' | 'accent' | 'warning' | 'neutral' }> = {
  OPS_AND_DELIVERY: { label: 'Store + Live Delivery', fill: '#1F2E5A', stroke: '#E0A21B', badgeTone: 'success' },
  STORE_HUB: { label: 'Store / Mill Hub', fill: '#1F2E5A', stroke: '#FFFFFF', badgeTone: 'accent' },
  DELIVERY_CITY: { label: 'Delivery City', fill: '#2E6F40', stroke: '#FFFFFF', badgeTone: 'success' },
  MANDI_TOWN: { label: 'Mandi Town', fill: '#D98A1B', stroke: '#1F2E5A', badgeTone: 'warning' },
  WAITLIST_DEMAND: { label: 'Waitlist Demand City', fill: '#C2321E', stroke: '#FFFFFF', badgeTone: 'warning' },
};

let geoCache: StatesFC | null = null;
function useStatesGeo() {
  const [fc, setFc] = useState<StatesFC | null>(geoCache);
  useEffect(() => {
    if (geoCache) return;
    fetch('/geo/india-states.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: StatesFC) => {
        geoCache = d;
        setFc(d);
      })
      .catch(() => undefined);
  }, []);
  return fc;
}

const DEFAULT_LAYERS = {
  borders: true,
  stateLabels: true,
  districts: true,
  cities: true,
  corridors: true,
  parcels: true,
  farmers: true,
  fpos: true,
  stores: true,
  mandis: true,
  collectionPoints: true,
  deliveryZones: true,
  heat: false,
};

type DistributionTab = 'states' | 'districts' | 'cities';

export function NetworkMap() {
  const { data: user } = useSession();
  const fc = useStatesGeo();
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; moved: number } | null>(null);

  // Viewport transform defaulting zoomed into Bihar + Jharkhand sourcing belt
  const [t, setT] = useState({ k: 3.1, x: -1010, y: -600 });
  const [basemap, setBasemap] = useState<'auto' | 'road' | 'satellite'>('auto');
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [showLayerMenu, setShowLayerMenu] = useState(false);

  // Cascading regional filters (State -> District -> City) + farmer filters
  const [stateCode, setStateCode] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [segment, setSegment] = useState('');
  const [crop, setCrop] = useState('');
  const [status, setStatus] = useState('');

  // Side / Bottom Regional & Feature Inspectors
  const [selectedFarmer, setSelectedFarmer] = useState<MapFarmerFeature | null>(null);
  const [focusedDistrict, setFocusedDistrict] = useState<MapDistrictNode | null>(null);
  const [focusedCity, setFocusedCity] = useState<MapCityNode | null>(null);
  const [distTab, setDistTab] = useState<DistributionTab>('districts');
  const [hoverTip, setHoverTip] = useState<{ x: number; y: number; title: string; subtitle: string; detail?: string } | null>(null);

  // Find-by-mobile lookup state
  const [phoneSearch, setPhoneSearch] = useState('');
  const [lookupResult, setLookupResult] = useState<FarmerLookupResult | null>(null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [shareLinkInfo, setShareLinkInfo] = useState<{ name: string; sharePath: string } | null>(null);

  const googleKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const effectiveBasemap = basemap === 'auto' ? (t.k >= 7 ? 'satellite' : 'road') : basemap;

  const projection = useMemo(() => (fc ? geoMercator().fitExtent([[24, 24], [W - 24, H - 24]], fc) : null), [fc]);
  const path = useMemo(() => (projection ? geoPath(projection) : null), [projection]);

  // Compute approximate geographic bbox from current viewport transform
  const bbox = useMemo(() => {
    if (!projection?.invert) {
      return { minLat: 19, minLng: 79, maxLat: 29, maxLng: 90, zoom: Math.round(t.k * 2.5) };
    }
    const tl = projection.invert([(0 - t.x) / t.k, (0 - t.y) / t.k]) ?? [68, 37];
    const br = projection.invert([(W - t.x) / t.k, (H - t.y) / t.k]) ?? [98, 6];
    return {
      minLat: Number(Math.max(6, Math.min(tl[1], br[1]) - 1).toFixed(4)),
      maxLat: Number(Math.min(38, Math.max(tl[1], br[1]) + 1).toFixed(4)),
      minLng: Number(Math.max(68, Math.min(tl[0], br[0]) - 1).toFixed(4)),
      maxLng: Number(Math.min(98, Math.max(tl[0], br[0]) + 1).toFixed(4)),
      zoom: Math.min(20, Math.max(5, Math.round(5 + Math.log2(t.k) * 3))),
    };
  }, [projection, t]);

  const { data: features, isFetching } = useApi<MapFeaturesResponse>(
    ['map-features', bbox.minLat, bbox.maxLat, bbox.minLng, bbox.maxLng, bbox.zoom, stateCode, district, city, segment, crop, status],
    `/map/features${qs({ ...bbox, stateCode, district, city, segment, crop, status })}`,
    { placeholderData: (p) => p },
  );

  const flyToLatLng = useCallback(
    (lat: number, lng: number, targetZoom = 7.5) => {
      if (!projection) return;
      const xy = projection([lng, lat]);
      if (!xy) return;
      const k = Math.min(MAX_ZOOM, Math.max(1, targetZoom));
      setT({ k, x: W / 2 - xy[0] * k, y: H / 2 - xy[1] * k });
    },
    [projection],
  );

  const fitToStates = useCallback(
    (codes: readonly StateCode[]) => {
      if (!fc || !path) return;
      const feats = fc.features.filter((f) => codes.includes(f.properties.code));
      if (!feats.length) return;
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const f of feats) {
        const [[a, b], [c, d]] = path.bounds(f);
        x0 = Math.min(x0, a);
        y0 = Math.min(y0, b);
        x1 = Math.max(x1, c);
        y1 = Math.max(y1, d);
      }
      const k = Math.min(MAX_ZOOM, Math.max(1, 0.84 / Math.max((x1 - x0) / W, (y1 - y0) / H)));
      setT({ k, x: W / 2 - (k * (x0 + x1)) / 2, y: H / 2 - (k * (y0 + y1)) / 2 });
    },
    [fc, path],
  );

  const fitAllIndia = useCallback(() => {
    setT({ k: 1, x: 0, y: 0 });
  }, []);

  const zoomAt = useCallback((factor: number, cx = W / 2, cy = H / 2) => {
    setT((p) => {
      const k = Math.min(MAX_ZOOM, Math.max(1, p.k * factor));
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
      api.post<{ token: string; sharePath: string }>(`/farmers/${id}/location-requests`, { type: 'FARM', channel: 'WHATSAPP' }),
    {
      success: 'Share-location link created (72h single-use)',
      onSuccess: (res) => {
        setShareLinkInfo({ name: lookupResult?.matches[0]?.firstName ?? 'Farmer', sharePath: res.sharePath });
      },
    },
  );

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const cx = ((e.clientX - r.left) / r.width) * W;
      const cy = ((e.clientY - r.top) / r.height) * H;
      zoomAt(e.deltaY < 0 ? 1.28 : 0.78, cx, cy);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt, fc]);

  const showHover = (e: ReactMouseEvent<SVGElement>, title: string, subtitle: string, detail?: string) => {
    if (!wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    setHoverTip({ x: e.clientX - r.left, y: e.clientY - r.top, title, subtitle, detail });
  };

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

  const writer = canWrite(user);
  const clusterMode = (features?.farmers.length ?? 0) > 150 && t.k < 8;
  const maxDistrictCount = Math.max(1, ...(features?.districts ?? []).map((d) => d.farmersCount + d.storesCount * 3));

  const selectDistrict = (d: MapDistrictNode) => {
    setFocusedCity(null);
    setSelectedFarmer(null);
    setFocusedDistrict(d);
    setStateCode(d.stateCode);
    setDistrict(d.name);
    setCity('');
    flyToLatLng(d.centroidLat, d.centroidLng, 6.8);
  };

  const selectCity = (c: MapCityNode) => {
    setFocusedDistrict(null);
    setSelectedFarmer(null);
    setFocusedCity(c);
    setStateCode(c.stateCode);
    setDistrict(c.district);
    setCity(c.name);
    flyToLatLng(c.latitude, c.longitude, 9.5);
  };

  const clearGeoFilters = () => {
    setStateCode('');
    setDistrict('');
    setCity('');
    setSegment('');
    setCrop('');
    setStatus('');
    setFocusedDistrict(null);
    setFocusedCity(null);
  };

  return (
    <div className="space-y-4">
      {/* Find Farmer by Mobile & Cascading Regional Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 bg-white p-2.5">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (phoneSearch.trim()) runPhoneLookup.mutate(phoneSearch.trim());
          }}
        >
          <div className="relative w-60">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-400" aria-hidden />
            <Input
              value={phoneSearch}
              onChange={(e) => setPhoneSearch(e.target.value)}
              placeholder="Find farmer by mobile (10 digits)"
              className="h-9 pl-8 text-sm"
              aria-label="Find farmer by mobile number"
            />
          </div>
          {writer && (
            <Button type="submit" size="sm" loading={runPhoneLookup.isPending} disabled={phoneSearch.trim().length < 10}>
              Locate
            </Button>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-36">
            <Select
              aria-label="Filter map by state"
              options={STATE_OPTIONS}
              placeholder="All states"
              value={stateCode}
              onChange={(e) => {
                const next = e.target.value as StateCode | '';
                setStateCode(next);
                setDistrict('');
                setCity('');
                setFocusedDistrict(null);
                setFocusedCity(null);
                if (next) fitToStates([next]);
                else fitAllIndia();
              }}
              className="h-9 text-xs"
            />
          </div>
          <div className="w-36">
            <Select
              aria-label="Filter map by district"
              options={districtOptions}
              placeholder="All districts"
              value={district}
              onChange={(e) => {
                const val = e.target.value;
                setDistrict(val);
                setCity('');
                setFocusedCity(null);
                const hit = features?.districts.find((d) => d.name === val);
                if (hit) selectDistrict(hit);
                else setFocusedDistrict(null);
              }}
              className="h-9 text-xs"
            />
          </div>
          <div className="w-36">
            <Select
              aria-label="Filter map by city"
              options={cityOptions}
              placeholder="All cities"
              value={city}
              onChange={(e) => {
                const val = e.target.value;
                setCity(val);
                const hit = features?.cities.find((c) => c.name === val);
                if (hit) selectCity(hit);
                else setFocusedCity(null);
              }}
              className="h-9 text-xs"
            />
          </div>
          <div className="w-32">
            <Select
              aria-label="Filter map by segment"
              placeholder="All segments"
              options={LOYALTY_SEGMENTS.map((s) => ({ value: s, label: humanize(s) }))}
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <div className="w-28">
            <Select aria-label="Filter map by status" options={OPT.farmerStatus} placeholder="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 text-xs" />
          </div>
          <Input
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
            placeholder="Crop"
            className="h-9 w-24 text-xs"
            aria-label="Filter map by crop"
          />
          {(stateCode || district || city || segment || crop || status) && (
            <Button size="sm" variant="ghost" onClick={clearGeoFilters}>
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Find-by-mobile shared family number results */}
      {lookupErr && (
        <div className="rounded-md border border-sindoor-300 bg-sindoor-50 px-3 py-2 text-xs text-sindoor-800">{lookupErr}</div>
      )}
      {lookupResult && (
        <div className="rounded-lg border border-neel-200 bg-neel-50/60 p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-neel-900">
              Mobile lookup ({lookupResult.matches.length} farmer{lookupResult.matches.length === 1 ? '' : 's'} registered · {lookupResult.lookupsRemainingToday} lookups left today)
            </p>
            <button type="button" onClick={() => setLookupResult(null)} className="text-xs text-ink-500 hover:text-ink-900">
              Dismiss
            </button>
          </div>
          {lookupResult.matches.length === 0 ? (
            <p className="mt-1 text-xs text-ink-600">No consented farmer profile found for that mobile number.</p>
          ) : (
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {lookupResult.matches.map((m: FarmerLookupMatch) => (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-md border border-ink-200 bg-white px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-900">
                      {m.firstName} {m.lastName ?? ''} <span className="text-ink-500">({humanize(m.phoneOwner)})</span>
                    </p>
                    <p className="truncate text-ink-500">{m.village}, {m.district} {m.fpoName ? `· ${m.fpoName}` : ''}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {m.latitude != null && m.longitude != null ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          flyToLatLng(m.latitude!, m.longitude!, 11);
                          const hit = features?.farmers.find((f) => f.id === m.id);
                          if (hit) setSelectedFarmer(hit);
                        }}
                      >
                        Jump
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={askShareLink.isPending}
                        onClick={() => askShareLink.mutate({ id: m.id, name: m.firstName })}
                      >
                        Ask location
                      </Button>
                    )}
                    <Link href={`/farmers/${m.id}`} className="rounded border border-ink-200 px-2 py-1 text-neel-700 hover:bg-ink-50">
                      Profile
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
          {shareLinkInfo && (
            <p className="mt-2 rounded border border-dhaan-300 bg-dhaan-50 px-2.5 py-1.5 text-xs text-dhaan-900">
              Consent share-location URL (valid 72h): <code className="font-mono font-semibold">{shareLinkInfo.sharePath}</code>
            </p>
          )}
        </div>
      )}

      {/* Main Map Viewport + Feature/Region Inspector */}
      <div className={cn('grid gap-4', selectedFarmer || focusedDistrict || focusedCity ? 'xl:grid-cols-[minmax(0,1fr)_350px]' : '')}>
        <div
          ref={wrapRef}
          className={cn(
            'relative overflow-hidden rounded-xl border border-ink-200 shadow-xs transition-colors',
            effectiveBasemap === 'satellite' ? 'bg-[#17211C]' : 'bg-[#EFE9DC]',
          )}
        >
          {/* Floating Map Controls & Quick Regional Presets */}
          <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowLayerMenu((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ink-300 bg-white/95 px-2.5 text-xs font-medium text-ink-800 shadow-xs hover:bg-white"
            >
              <Layers className="size-3.5 text-neel-700" aria-hidden />
              Layers ({Object.values(layers).filter(Boolean).length}/13)
            </button>
            <button
              type="button"
              onClick={() => setBasemap((b) => (b === 'satellite' ? 'road' : 'satellite'))}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ink-300 bg-white/95 px-2.5 text-xs font-medium text-ink-800 shadow-xs hover:bg-white"
            >
              <Satellite className="size-3.5 text-neel-700" aria-hidden />
              {effectiveBasemap === 'satellite' ? 'Satellite + Labels' : 'Atlas view'}
            </button>
            <button
              type="button"
              onClick={fitAllIndia}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-ink-300 bg-white/95 px-2.5 text-xs font-medium text-ink-800 shadow-xs hover:bg-white"
            >
              <Maximize2 className="size-3.5" aria-hidden /> All India
            </button>
            <button
              type="button"
              onClick={() => fitToStates(SOURCING_BELT)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-ink-300 bg-white/95 px-2.5 text-xs font-medium text-ink-800 shadow-xs hover:bg-white"
            >
              <Compass className="size-3.5 text-dhaan-700" aria-hidden /> Sourcing Belt
            </button>
            <button
              type="button"
              onClick={() => {
                setStateCode('JH');
                fitToStates(['JH']);
              }}
              className={cn(
                'inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-medium shadow-xs',
                stateCode === 'JH' ? 'border-neel-800 bg-neel-800 text-white' : 'border-ink-300 bg-white/95 text-ink-800 hover:bg-white',
              )}
            >
              Jharkhand
            </button>
            <button
              type="button"
              onClick={() => {
                setStateCode('BR');
                fitToStates(['BR']);
              }}
              className={cn(
                'inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-medium shadow-xs',
                stateCode === 'BR' ? 'border-neel-800 bg-neel-800 text-white' : 'border-ink-300 bg-white/95 text-ink-800 hover:bg-white',
              )}
            >
              Bihar
            </button>
            {isFetching && (
              <span className="inline-flex h-8 items-center gap-1 rounded-md bg-white/90 px-2.5 text-xs text-ink-600 shadow-xs">
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> Loading region
              </span>
            )}
          </div>

          {showLayerMenu && (
            <div className="absolute top-13 left-3 z-20 w-64 rounded-lg border border-ink-200 bg-white p-3 text-xs shadow-lg">
              <div className="mb-2 flex items-center justify-between font-semibold text-ink-900">
                <span>Regional &amp; Field Layers</span>
                <button type="button" onClick={() => setShowLayerMenu(false)} aria-label="Close layer menu">
                  <X className="size-3.5" />
                </button>
              </div>
              {(
                [
                  ['borders', 'State boundaries (all 36 states/UTs)'],
                  ['stateLabels', 'State names & footprints'],
                  ['districts', 'District hubs & farmer density'],
                  ['cities', 'Cities, towns & delivery hubs'],
                  ['corridors', 'Sourcing -> Hub -> City routes'],
                  ['parcels', 'Farm field parcels (zoom 11+)'],
                  ['farmers', 'Farmers (segment colours)'],
                  ['fpos', 'FPOs (quality band colours)'],
                  ['stores', 'Stores, mills & warehouses'],
                  ['mandis', 'Mandis & modal prices'],
                  ['collectionPoints', 'Collection points'],
                  ['deliveryZones', 'Delivery pincode zones'],
                  ['heat', 'Marketable surplus heat'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 py-1 text-ink-700 hover:text-ink-950">
                  <input
                    type="checkbox"
                    checked={layers[key]}
                    onChange={(e) => setLayers((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="rounded border-ink-300"
                  />
                  {label}
                </label>
              ))}
            </div>
          )}

          {/* Zoom buttons */}
          <div className="absolute right-3 bottom-12 z-10 flex flex-col overflow-hidden rounded-md border border-ink-300 bg-white/95 shadow-xs">
            <button type="button" onClick={() => zoomAt(1.4)} className="border-b border-ink-200 p-2 hover:bg-ink-50" aria-label="Zoom in">
              <Plus className="size-4" />
            </button>
            <button type="button" onClick={() => zoomAt(0.7)} className="p-2 hover:bg-ink-50" aria-label="Zoom out">
              <Minus className="size-4" />
            </button>
          </div>

          {/* Floating Tooltip */}
          {hoverTip && (
            <div
              className="pointer-events-none absolute z-20 max-w-64 -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-lg border border-neel-700 bg-neel-950/95 px-3 py-2 text-xs text-white shadow-xl"
              style={{ left: hoverTip.x, top: hoverTip.y }}
            >
              <p className="font-semibold text-haldi-300">{hoverTip.title}</p>
              <p className="mt-0.5 text-neel-100">{hoverTip.subtitle}</p>
              {hoverTip.detail && <p className="mt-0.5 text-[11px] text-neel-200">{hoverTip.detail}</p>}
            </div>
          )}

          {/* Interactive Hierarchical India Spatial SVG Canvas */}
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="h-[520px] w-full touch-none select-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              drag.current = { px: e.clientX, py: e.clientY, moved: 0 };
            }}
            onPointerMove={(e) => {
              if (!drag.current || !svgRef.current) return;
              const r = svgRef.current.getBoundingClientRect();
              const dx = ((e.clientX - drag.current.px) / r.width) * W;
              const dy = ((e.clientY - drag.current.py) / r.height) * H;
              drag.current.moved += Math.hypot(dx, dy);
              drag.current.px = e.clientX;
              drag.current.py = e.clientY;
              setHoverTip(null);
              setT((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
            }}
            onPointerUp={() => {
              setTimeout(() => (drag.current = null), 0);
            }}
            onPointerLeave={() => setHoverTip(null)}
          >
            {effectiveBasemap === 'satellite' && (
              <defs>
                <pattern id="satGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.6" />
                </pattern>
              </defs>
            )}
            {effectiveBasemap === 'satellite' && <rect width={W} height={H} fill="url(#satGrid)" />}

            <g transform={`translate(${t.x}, ${t.y}) scale(${t.k})`}>
              {/* 1. State Boundaries (All 36 States/UTs) */}
              {layers.borders &&
                fc?.features.map((feat) => {
                  const code = feat.properties.code;
                  const summary = stateSummaryByCode.get(code);
                  const isBelt = SOURCING_BELT.includes(code);
                  const isSelectedState = stateCode === code;
                  const fill =
                    effectiveBasemap === 'satellite'
                      ? isSelectedState
                        ? 'rgba(217, 138, 27, 0.24)'
                        : isBelt
                          ? 'rgba(46, 111, 64, 0.35)'
                          : 'rgba(38, 63, 45, 0.25)'
                      : isSelectedState
                        ? '#F7ECD4'
                        : isBelt
                          ? '#EAE1CE'
                          : summary
                            ? '#E8EAE3'
                            : '#F4F1EA';
                  return (
                    <path
                      key={code}
                      d={path?.(feat) ?? ''}
                      fill={fill}
                      stroke={isSelectedState ? '#D98A1B' : effectiveBasemap === 'satellite' ? 'rgba(255,255,255,0.34)' : '#B8AF9F'}
                      strokeWidth={(isSelectedState ? 1.8 : 0.85) / t.k}
                      className="cursor-pointer transition-opacity hover:opacity-90"
                      onMouseMove={(e) =>
                        showHover(
                          e,
                          `${feat.properties.name} (${code})`,
                          summary
                            ? `${summary.districtsCount} districts · ${summary.citiesCount} cities · ${summary.farmersCount} farmers`
                            : 'No Agahani records yet (click to focus)',
                          summary
                            ? `${summary.fposCount} FPOs · ${summary.storesCount} stores · ${summary.leadsCount} web leads`
                            : undefined,
                        )
                      }
                      onMouseLeave={() => setHoverTip(null)}
                      onClick={() => {
                        if ((drag.current?.moved ?? 0) > 4) return;
                        setStateCode(code);
                        setDistrict('');
                        setCity('');
                        setFocusedDistrict(null);
                        setFocusedCity(null);
                        fitToStates([code]);
                      }}
                    />
                  );
                })}

              {/* 2. Supply Corridors (Sourcing Districts -> Store Hubs -> Delivery Cities) */}
              {layers.corridors &&
                projection &&
                features?.corridors.map((arc, idx) => {
                  const p1 = projection([arc.fromLng, arc.fromLat]);
                  const p2 = projection([arc.toLng, arc.toLat]);
                  if (!p1 || !p2) return null;
                  const mx = (p1[0] + p2[0]) / 2;
                  const my = (p1[1] + p2[1]) / 2 - Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 0.14;
                  const stroke = arc.kind === 'SOURCING_TO_HUB' ? '#1F2E5A' : '#2E6F40';
                  return (
                    <path
                      key={`corridor-${idx}-${arc.fromName}-${arc.toName}`}
                      d={`M ${p1[0]} ${p1[1]} Q ${mx} ${my} ${p2[0]} ${p2[1]}`}
                      fill="none"
                      stroke={effectiveBasemap === 'satellite' ? '#E0A21B' : stroke}
                      strokeOpacity={0.48}
                      strokeDasharray={`${4 / t.k} ${3 / t.k}`}
                      strokeWidth={1.35 / t.k}
                      pointerEvents="none"
                    />
                  );
                })}

              {/* 3. District Distribution Halos & Boundaries */}
              {layers.districts &&
                projection &&
                features?.districts.map((d) => {
                  const xy = projection([d.centroidLng, d.centroidLat]);
                  if (!xy) return null;
                  const weight = d.farmersCount + d.fposCount * 2 + d.storesCount * 3;
                  const radius = (8 + (weight / maxDistrictCount) * 16) / Math.pow(t.k, 0.72);
                  const isFocused = focusedDistrict?.key === d.key || district.toLowerCase() === d.name.toLowerCase();
                  return (
                    <g
                      key={d.key}
                      transform={`translate(${xy[0]}, ${xy[1]})`}
                      className="cursor-pointer"
                      onMouseMove={(e) =>
                        showHover(
                          e,
                          `${d.name} District (${STATE_NAME[d.stateCode]})`,
                          `${d.farmersCount} farmers · ${d.fposCount} FPOs · ${d.storesCount} stores`,
                          `Cities: ${d.cities.join(', ') || '—'} · Surplus: ${formatNumber(d.surplusQuintal)} qtl`,
                        )
                      }
                      onMouseLeave={() => setHoverTip(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectDistrict(d);
                      }}
                    >
                      <circle
                        r={radius}
                        fill={isFocused ? 'rgba(217, 138, 27, 0.24)' : 'rgba(31, 46, 90, 0.08)'}
                        stroke={isFocused ? '#D98A1B' : '#1F2E5A'}
                        strokeOpacity={isFocused ? 0.95 : 0.4}
                        strokeDasharray={isFocused ? undefined : `${3 / t.k} ${2 / t.k}`}
                        strokeWidth={(isFocused ? 2 : 1.1) / t.k}
                      />
                    </g>
                  );
                })}

              {/* Surplus heat blobs */}
              {layers.heat &&
                projection &&
                features?.farmers
                  .filter((f) => f.surplusQuintal > 0)
                  .map((f) => {
                    const xy = projection([f.longitude, f.latitude]);
                    if (!xy) return null;
                    return (
                      <circle
                        key={`heat-${f.id}`}
                        cx={xy[0]}
                        cy={xy[1]}
                        r={Math.max(4, Math.min(20, f.surplusQuintal * 0.4)) / Math.sqrt(t.k)}
                        fill="rgba(217, 119, 6, 0.24)"
                      />
                    );
                  })}

              {/* Delivery zones */}
              {layers.deliveryZones &&
                projection &&
                features?.deliveryZones.map((z) => {
                  const xy = projection([z.longitude, z.latitude]);
                  if (!xy) return null;
                  return (
                    <circle
                      key={`dz-${z.pincode}`}
                      cx={xy[0]}
                      cy={xy[1]}
                      r={10 / Math.pow(t.k, 0.8)}
                      fill={z.status === 'LIVE' ? 'rgba(47, 107, 58, 0.18)' : 'transparent'}
                      stroke="#2F6B3A"
                      strokeDasharray={z.status === 'COMING_SOON' ? `${3 / t.k} ${2 / t.k}` : undefined}
                      strokeWidth={1.3 / t.k}
                      onMouseMove={(e) =>
                        showHover(e, `Pincode ${z.pincode} — ${z.locality}`, `${z.city}, ${STATE_NAME[z.stateCode]}`, `Zone status: ${z.status}`)
                      }
                      onMouseLeave={() => setHoverTip(null)}
                    />
                  );
                })}

              {/* Farm parcels (field boundary polygons at zoom 11+) */}
              {layers.parcels &&
                projection &&
                features?.parcels.map((p) => {
                  const pts = p.vertices
                    .map(([lat, lng]) => projection([lng, lat]))
                    .filter((pt): pt is [number, number] => Boolean(pt))
                    .map(([x, y]) => `${x},${y}`)
                    .join(' ');
                  if (!pts) return null;
                  return (
                    <polygon
                      key={p.id}
                      points={pts}
                      fill={SEGMENT_COLOUR[p.segment]}
                      fillOpacity={0.35}
                      stroke={p.areaDiffers || p.overlapsFlag ? '#F59E0B' : '#FFFFFF'}
                      strokeWidth={1.3 / t.k}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        const hit = features.farmers.find((f) => f.id === p.farmerId);
                        if (hit) {
                          setFocusedDistrict(null);
                          setFocusedCity(null);
                          setSelectedFarmer(hit);
                        }
                      }}
                    />
                  );
                })}

              {/* Farmers */}
              {layers.farmers &&
                projection &&
                features?.farmers.map((f, idx) => {
                  if (clusterMode && idx % 3 !== 0) return null;
                  const xy = projection([f.longitude, f.latitude]);
                  if (!xy) return null;
                  const selected = selectedFarmer?.id === f.id;
                  return (
                    <circle
                      key={f.id}
                      cx={xy[0]}
                      cy={xy[1]}
                      r={(selected ? 6.5 : 4.2) / Math.pow(t.k, 0.8)}
                      fill={SEGMENT_COLOUR[f.segment]}
                      stroke="#FFFFFF"
                      strokeWidth={(selected ? 2 : 1) / Math.pow(t.k, 0.8)}
                      className="cursor-pointer"
                      onMouseMove={(e) =>
                        showHover(e, f.name, `${f.village}, ${f.block}, ${f.district}`, `${humanize(f.segment)} · ${f.declaredLandAcres} ac`)
                      }
                      onMouseLeave={() => setHoverTip(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusedDistrict(null);
                        setFocusedCity(null);
                        setSelectedFarmer(f);
                      }}
                    />
                  );
                })}

              {/* FPO markers */}
              {layers.fpos &&
                projection &&
                features?.fpos.map((fp) => {
                  const xy = projection([fp.longitude, fp.latitude]);
                  if (!xy) return null;
                  return (
                    <g
                      key={fp.id}
                      transform={`translate(${xy[0]}, ${xy[1]})`}
                      className="cursor-pointer"
                      onMouseMove={(e) =>
                        showHover(e, fp.name, `${fp.district}, ${STATE_NAME[fp.stateCode]}`, `${fp.totalMembers} members · ${humanize(fp.qualityBand)}`)
                      }
                      onMouseLeave={() => setHoverTip(null)}
                    >
                      <circle r={5.8 / Math.pow(t.k, 0.8)} fill={QUALITY_COLOUR[fp.qualityBand]} stroke="#FFFFFF" strokeWidth={1.4 / Math.pow(t.k, 0.8)} />
                    </g>
                  );
                })}

              {/* Cities & Urban Distribution Nodes */}
              {layers.cities &&
                projection &&
                features?.cities.map((c) => {
                  const xy = projection([c.longitude, c.latitude]);
                  if (!xy) return null;
                  const style = CITY_KIND_STYLE[c.kind];
                  const isFocused = focusedCity?.key === c.key || city.toLowerCase() === c.name.toLowerCase();
                  const r = (c.storesCount > 0 ? 6.5 : 4.8) / Math.pow(t.k, 0.78);
                  return (
                    <g
                      key={c.key}
                      transform={`translate(${xy[0]}, ${xy[1]})`}
                      className="cursor-pointer"
                      onMouseMove={(e) =>
                        showHover(
                          e,
                          `${c.name} (${STATE_NAME[c.stateCode]})`,
                          `${style.label} · ${c.district} District`,
                          `${c.storesCount} stores · ${c.liveZonesCount}/${c.deliveryZonesCount} zones live · ${c.leadsCount} leads`,
                        )
                      }
                      onMouseLeave={() => setHoverTip(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectCity(c);
                      }}
                    >
                      <circle
                        r={isFocused ? r * 1.45 : r}
                        fill={style.fill}
                        stroke={isFocused ? '#E0A21B' : style.stroke}
                        strokeWidth={(isFocused ? 2.2 : 1.5) / Math.pow(t.k, 0.78)}
                      />
                    </g>
                  );
                })}

              {/* Stores, mills & warehouses (squares) */}
              {layers.stores &&
                projection &&
                features?.stores.map((st) => {
                  const xy = projection([st.longitude, st.latitude]);
                  if (!xy) return null;
                  const sz = 8.5 / Math.pow(t.k, 0.8);
                  return (
                    <rect
                      key={st.id}
                      x={xy[0] - sz / 2}
                      y={xy[1] - sz / 2}
                      width={sz}
                      height={sz}
                      fill={st.status === 'OPERATIONAL' ? '#1F2E5A' : '#FFFFFF'}
                      stroke="#E0A21B"
                      strokeWidth={1.6 / Math.pow(t.k, 0.8)}
                      onMouseMove={(e) =>
                        showHover(e, st.name, `${st.city}, ${st.district} (${STATE_NAME[st.stateCode]})`, `${humanize(st.type)} · ${humanize(st.status)}`)
                      }
                      onMouseLeave={() => setHoverTip(null)}
                    />
                  );
                })}

              {/* Mandis (amber diamonds) */}
              {layers.mandis &&
                projection &&
                features?.mandis.map((m) => {
                  const xy = projection([m.longitude, m.latitude]);
                  if (!xy) return null;
                  const priceTip = m.latestPrices.map((lp) => `${lp.crop}: ₹${lp.modalInr}`).join(' | ');
                  const d = 5.5 / Math.pow(t.k, 0.8);
                  return (
                    <g
                      key={m.id}
                      transform={`translate(${xy[0]}, ${xy[1]})`}
                      onMouseMove={(e) => showHover(e, m.name, `${m.district}, ${STATE_NAME[m.stateCode]}`, priceTip || 'Agmarknet tracked mandi')}
                      onMouseLeave={() => setHoverTip(null)}
                    >
                      <polygon
                        points={`0,${-d * 1.3} ${d},0 0,${d} ${-d},0`}
                        fill="#F59E0B"
                        stroke="#1F2E5A"
                        strokeWidth={1 / Math.pow(t.k, 0.8)}
                      />
                    </g>
                  );
                })}

              {/* Collection points */}
              {layers.collectionPoints &&
                projection &&
                features?.collectionPoints.map((cp) => {
                  const xy = projection([cp.longitude, cp.latitude]);
                  if (!xy) return null;
                  const s = 3.5 / Math.pow(t.k, 0.8);
                  return (
                    <rect
                      key={cp.id}
                      x={xy[0] - s}
                      y={xy[1] - s}
                      width={s * 2}
                      height={s * 2}
                      transform={`rotate(45 ${xy[0]} ${xy[1]})`}
                      fill="#57534E"
                      stroke="#FFFFFF"
                      strokeWidth={0.9 / Math.pow(t.k, 0.8)}
                      onMouseMove={(e) => showHover(e, cp.name, `${cp.district}, ${STATE_NAME[cp.stateCode]}`)}
                      onMouseLeave={() => setHoverTip(null)}
                    />
                  );
                })}

              {/* Labels Tier 1: State Names & Codes */}
              {layers.stateLabels &&
                fc?.features.map((feat) => {
                  const [cx, cy] = path?.centroid(feat) ?? [NaN, NaN];
                  if (!Number.isFinite(cx)) return null;
                  const code = feat.properties.code;
                  const sum = stateSummaryByCode.get(code);
                  // At national view, label key & larger states; when zoomed, label all states
                  if (t.k < 1.8 && !sum && !['MH', 'MP', 'RJ', 'UP', 'GJ', 'KA', 'AP', 'TN', 'TS', 'OD', 'CG', 'WB', 'BR', 'JH', 'AS'].includes(code)) {
                    return null;
                  }
                  const label = t.k >= 2.2 ? feat.properties.name : code;
                  return (
                    <text
                      key={`stlbl-${code}`}
                      x={cx}
                      y={cy}
                      textAnchor="middle"
                      fontSize={(t.k >= 2.2 ? 12 : 9.5) / t.k}
                      fontWeight={700}
                      fill={effectiveBasemap === 'satellite' ? '#E2E8F0' : '#4A433B'}
                      stroke={effectiveBasemap === 'satellite' ? '#17211C' : '#F4EFE4'}
                      strokeWidth={3 / t.k}
                      style={{ paintOrder: 'stroke' }}
                      pointerEvents="none"
                    >
                      {label}
                    </text>
                  );
                })}

              {/* Labels Tier 2: District Names + Farmer Counts */}
              {layers.districts &&
                t.k >= 2.1 &&
                projection &&
                features?.districts.map((d) => {
                  const xy = projection([d.centroidLng, d.centroidLat]);
                  if (!xy) return null;
                  return (
                    <text
                      key={`dtlbl-${d.key}`}
                      x={xy[0]}
                      y={xy[1] - 11 / Math.pow(t.k, 0.78)}
                      textAnchor="middle"
                      fontSize={9.5 / Math.pow(t.k, 0.82)}
                      fontWeight={600}
                      fill={effectiveBasemap === 'satellite' ? '#FDE68A' : '#1F2E5A'}
                      stroke={effectiveBasemap === 'satellite' ? '#17211C' : '#FAF7F2'}
                      strokeWidth={2.6 / Math.pow(t.k, 0.82)}
                      style={{ paintOrder: 'stroke' }}
                      pointerEvents="none"
                    >
                      {d.name} ({d.farmersCount})
                    </text>
                  );
                })}

              {/* Labels Tier 3: City / Distribution Hub Names */}
              {layers.cities &&
                projection &&
                features?.cities.map((c) => {
                  if (t.k < 2.2 && c.storesCount === 0 && c.liveZonesCount === 0) return null;
                  const xy = projection([c.longitude, c.latitude]);
                  if (!xy) return null;
                  return (
                    <text
                      key={`ctlbl-${c.key}`}
                      x={xy[0] + 7 / Math.pow(t.k, 0.82)}
                      y={xy[1] + 3 / Math.pow(t.k, 0.82)}
                      textAnchor="start"
                      fontSize={9 / Math.pow(t.k, 0.82)}
                      fontWeight={600}
                      fill={effectiveBasemap === 'satellite' ? '#FFFFFF' : '#1B4D2E'}
                      stroke={effectiveBasemap === 'satellite' ? '#17211C' : '#FFFFFF'}
                      strokeWidth={2.4 / Math.pow(t.k, 0.82)}
                      style={{ paintOrder: 'stroke' }}
                      pointerEvents="none"
                    >
                      {c.name}
                    </text>
                  );
                })}
            </g>
          </svg>

          {/* Map Legend & Regional Breadcrumb Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 bg-white/95 px-3 py-2 text-[11px] text-ink-600">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full border border-[#1F2E5A] bg-[#1F2E5A]/15" /> District cluster</span>
              <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full border-2 border-[#E0A21B] bg-[#1F2E5A]" /> Store + Delivery City</span>
              <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-[#2E6F40]" /> Live Delivery City</span>
              <span className="inline-flex items-center gap-1"><span className="size-2.5 rotate-45 bg-amber-500" /> Mandi</span>
              <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-[#1F6F3D]" /> Farmers</span>
              <span>
                Visible: <strong>{features?.stateSummaries.length ?? 0}</strong> states ·{' '}
                <strong>{features?.districts.length ?? 0}</strong> districts ·{' '}
                <strong>{features?.cities.length ?? 0}</strong> cities ·{' '}
                <strong>{formatNumber(features?.farmers.length ?? 0)}</strong> farmers
              </span>
            </div>
            <span className="text-ink-400">
              {googleKey ? 'Google Maps Platform enabled' : 'Agahani Geo Engine · LGD States, Districts & Cities'}
            </span>
          </div>
        </div>

        {/* Dynamic Side Inspector (Farmer OR District OR City) */}
        {selectedFarmer && (
          <aside className="flex flex-col justify-between rounded-xl border border-ink-200 bg-white p-4 text-sm shadow-xs">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-lg text-neel-900">{selectedFarmer.name}</p>
                  <p className="text-xs text-ink-500">
                    {selectedFarmer.code} · {selectedFarmer.village}, {selectedFarmer.block}, {selectedFarmer.district}, {STATE_NAME[selectedFarmer.stateCode]}
                  </p>
                </div>
                <button type="button" onClick={() => setSelectedFarmer(null)} aria-label="Close inspector" className="text-ink-400 hover:text-ink-700">
                  <X className="size-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={selectedFarmer.segment === 'AT_RISK' ? 'danger' : selectedFarmer.segment === 'CHAMPION' ? 'success' : 'accent'}>
                  {humanize(selectedFarmer.segment)}
                  {selectedFarmer.score != null ? ` · ${selectedFarmer.score}/100` : ''}
                </Badge>
                {selectedFarmer.openRequests > 0 && <Badge tone="warning">{selectedFarmer.openRequests} open request(s)</Badge>}
              </div>
              <dl className="space-y-2 border-t border-ink-100 pt-3 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-ink-500">Mobile</dt><dd className="font-medium tabular-nums">{selectedFarmer.phone}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink-500">FPO</dt><dd className="font-medium">{selectedFarmer.fpoName ?? 'Independent'}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink-500">Crops</dt><dd className="font-medium text-right">{selectedFarmer.crops.join(', ') || '—'}</dd></div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-500">Declared vs mapped</dt>
                  <dd className="font-medium tabular-nums">
                    {selectedFarmer.declaredLandAcres} ac vs {selectedFarmer.mappedAreaAcres} ac
                    {selectedFarmer.mappedAreaAcres > 0 &&
                      Math.abs(selectedFarmer.mappedAreaAcres - selectedFarmer.declaredLandAcres) / selectedFarmer.declaredLandAcres > 0.2 && (
                        <AlertTriangle className="ml-1 inline size-3.5 text-amber-600" aria-label="Area difference >20%" />
                      )}
                  </dd>
                </div>
                <div className="flex justify-between gap-2"><dt className="text-ink-500">Last lot supplied</dt><dd>{selectedFarmer.lastLotSummary ?? 'None yet'}</dd></div>
              </dl>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-ink-100 pt-3">
              <Link href={`/farmers/${selectedFarmer.id}`}><Button size="sm" className="w-full">Open profile</Button></Link>
              {!selectedFarmer.phoneMasked ? (
                <a href={`tel:+91${selectedFarmer.phone}`}><Button size="sm" variant="secondary" className="w-full"><Phone className="size-3.5" aria-hidden /> Call</Button></a>
              ) : (
                <Button size="sm" variant="secondary" disabled>Masked</Button>
              )}
              <Link href={`/farmers?broadcast=1&district=${encodeURIComponent(selectedFarmer.district)}`}><Button size="sm" variant="secondary" className="w-full"><Send className="size-3.5" aria-hidden /> Send price</Button></Link>
              <Link href={`/requests?new=1&farmerId=${selectedFarmer.id}`}><Button size="sm" variant="secondary" className="w-full"><MessageSquare className="size-3.5" aria-hidden /> Log request</Button></Link>
            </div>
          </aside>
        )}

        {!selectedFarmer && focusedDistrict && (
          <aside className="flex flex-col justify-between rounded-xl border border-ink-200 bg-white p-4 text-sm shadow-xs">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-neel-700">District Distribution</p>
                  <p className="font-display text-xl text-neel-900">{focusedDistrict.name}</p>
                  <p className="text-xs text-ink-500">
                    {STATE_NAME[focusedDistrict.stateCode]} {focusedDistrict.lgdCode ? `· ${focusedDistrict.lgdCode}` : ''}
                  </p>
                </div>
                <button type="button" onClick={() => setFocusedDistrict(null)} aria-label="Close district panel" className="text-ink-400 hover:text-ink-700">
                  <X className="size-4" />
                </button>
              </div>
              <dl className="grid grid-cols-2 gap-2.5 border-t border-ink-100 pt-3 text-xs">
                <div className="rounded bg-paper-50 p-2"><dt className="text-ink-500">Farmers</dt><dd className="text-base font-semibold tabular-nums">{focusedDistrict.farmersCount}</dd></div>
                <div className="rounded bg-paper-50 p-2"><dt className="text-ink-500">FPOs &amp; Mandis</dt><dd className="text-base font-semibold tabular-nums">{focusedDistrict.fposCount} · {focusedDistrict.mandisCount}</dd></div>
                <div className="rounded bg-paper-50 p-2"><dt className="text-ink-500">Registered Land</dt><dd className="text-base font-semibold tabular-nums">{formatNumber(focusedDistrict.totalAcres)} ac</dd></div>
                <div className="rounded bg-paper-50 p-2"><dt className="text-ink-500">Surplus</dt><dd className="text-base font-semibold tabular-nums">{formatNumber(focusedDistrict.surplusQuintal)} qtl</dd></div>
              </dl>
              <div className="space-y-1.5 text-xs">
                <p className="font-medium text-ink-700">Blocks ({focusedDistrict.blocks.length})</p>
                <div className="flex flex-wrap gap-1">
                  {focusedDistrict.blocks.length ? focusedDistrict.blocks.map((b) => <Badge key={b} tone="neutral">{b}</Badge>) : <span className="text-ink-400">No blocks mapped yet</span>}
                </div>
              </div>
              <div className="space-y-1.5 text-xs">
                <p className="font-medium text-ink-700">Cities &amp; Towns ({focusedDistrict.cities.length})</p>
                <div className="flex flex-wrap gap-1">
                  {focusedDistrict.cities.length ? focusedDistrict.cities.map((c) => <Badge key={c} tone="accent">{c}</Badge>) : <span className="text-ink-400">No urban hubs linked yet</span>}
                </div>
              </div>
            </div>
            <div className="mt-4 flex gap-2 border-t border-ink-100 pt-3">
              <Link href={`/farmers?district=${encodeURIComponent(focusedDistrict.name)}`} className="flex-1">
                <Button size="sm" className="w-full">View district farmers</Button>
              </Link>
              <Button size="sm" variant="secondary" onClick={clearGeoFilters}>All regions</Button>
            </div>
          </aside>
        )}

        {!selectedFarmer && !focusedDistrict && focusedCity && (
          <aside className="flex flex-col justify-between rounded-xl border border-ink-200 bg-white p-4 text-sm shadow-xs">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-dhaan-700">City Distribution Hub</p>
                  <p className="font-display text-xl text-neel-900">{focusedCity.name}</p>
                  <p className="text-xs text-ink-500">{focusedCity.district} District, {STATE_NAME[focusedCity.stateCode]}</p>
                </div>
                <button type="button" onClick={() => setFocusedCity(null)} aria-label="Close city panel" className="text-ink-400 hover:text-ink-700">
                  <X className="size-4" />
                </button>
              </div>
              <Badge tone={CITY_KIND_STYLE[focusedCity.kind].badgeTone}>{CITY_KIND_STYLE[focusedCity.kind].label}</Badge>
              <dl className="grid grid-cols-2 gap-2.5 border-t border-ink-100 pt-3 text-xs">
                <div className="rounded bg-paper-50 p-2"><dt className="text-ink-500">Stores / Mills</dt><dd className="text-base font-semibold tabular-nums">{focusedCity.operationalStores} / {focusedCity.storesCount}</dd></div>
                <div className="rounded bg-paper-50 p-2"><dt className="text-ink-500">Live Delivery Zones</dt><dd className="text-base font-semibold tabular-nums">{focusedCity.liveZonesCount} / {focusedCity.deliveryZonesCount}</dd></div>
                <div className="rounded bg-paper-50 p-2"><dt className="text-ink-500">Customer Leads</dt><dd className="text-base font-semibold tabular-nums">{focusedCity.leadsCount}</dd></div>
                <div className="rounded bg-paper-50 p-2"><dt className="text-ink-500">Live vs Waitlist</dt><dd className="text-base font-semibold tabular-nums">{focusedCity.serviceableLeads} / {focusedCity.waitlistLeads}</dd></div>
              </dl>
              <div className="space-y-1 text-xs">
                <p className="font-medium text-ink-700">Pincodes tracked ({focusedCity.pincodes.length})</p>
                <div className="flex flex-wrap gap-1">
                  {focusedCity.pincodes.length ? focusedCity.pincodes.map((pin) => <Badge key={pin}>{pin}</Badge>) : <span className="text-ink-400">No pincodes attached yet</span>}
                </div>
              </div>
            </div>
            <div className="mt-4 flex gap-2 border-t border-ink-100 pt-3">
              <Link href="/leads" className="flex-1"><Button size="sm" className="w-full">Open city zones &amp; leads</Button></Link>
              <Button size="sm" variant="secondary" onClick={clearGeoFilters}>All regions</Button>
            </div>
          </aside>
        )}
      </div>

      {/* State -> District -> City Interactive Regional Distribution Atlas */}
      <div className="rounded-xl border border-ink-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <Building2 className="size-4 text-neel-700" aria-hidden />
            <div>
              <h3 className="text-sm font-semibold text-ink-900">
                Regional &amp; City Distribution Matrix
                {stateCode ? ` · ${STATE_NAME[stateCode as StateCode]}` : ' · All Active States'}
                {district ? ` → ${district}` : ''}
                {city ? ` → ${city}` : ''}
              </h3>
              <p className="text-xs text-ink-500">Click any State, District, or City below to zoom and inspect its supply &amp; customer distribution.</p>
            </div>
          </div>
          <Segmented
            label="Regional distribution level"
            value={distTab}
            onChange={(v) => setDistTab(v as DistributionTab)}
            options={[
              { value: 'states', label: `States (${features?.stateSummaries.length ?? 0})` },
              { value: 'districts', label: `Districts (${features?.districts.length ?? 0})` },
              { value: 'cities', label: `Cities & Hubs (${features?.cities.length ?? 0})` },
            ]}
          />
        </div>

        <div className="overflow-x-auto">
          {distTab === 'states' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-ink-200 bg-paper-50 text-ink-500">
                  <th className="px-4 py-2 font-medium">State / UT</th>
                  <th className="px-3 py-2 text-right font-medium">Districts</th>
                  <th className="px-3 py-2 text-right font-medium">Cities</th>
                  <th className="px-3 py-2 text-right font-medium">Blocks</th>
                  <th className="px-3 py-2 text-right font-medium">Farmers</th>
                  <th className="px-3 py-2 text-right font-medium">FPOs</th>
                  <th className="px-3 py-2 text-right font-medium">Stores</th>
                  <th className="px-3 py-2 text-right font-medium">Mandis</th>
                  <th className="px-3 py-2 text-right font-medium">Delivery Zones (Live)</th>
                  <th className="px-4 py-2 text-right font-medium">Surplus (Qtl)</th>
                </tr>
              </thead>
              <tbody>
                {(features?.stateSummaries ?? []).map((s) => (
                  <tr
                    key={s.stateCode}
                    onClick={() => {
                      setStateCode(s.stateCode);
                      setDistrict('');
                      setCity('');
                      fitToStates([s.stateCode]);
                      setDistTab('districts');
                    }}
                    className="cursor-pointer border-b border-ink-100 hover:bg-haldi-50/50"
                  >
                    <td className="px-4 py-2 font-medium text-neel-900">
                      {s.stateName} <span className="text-ink-400">({s.stateCode})</span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{s.districtsCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{s.citiesCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{s.blocksCount}</td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums">{s.farmersCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{s.fposCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{s.storesCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{s.mandisCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{s.liveZonesCount} / {s.deliveryZonesCount}</td>
                    <td className="px-4 py-2 text-right font-medium tabular-nums">{formatNumber(s.surplusQuintal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {distTab === 'districts' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-ink-200 bg-paper-50 text-ink-500">
                  <th className="px-4 py-2 font-medium">District</th>
                  <th className="px-3 py-2 font-medium">State</th>
                  <th className="px-3 py-2 font-medium">Cities &amp; Blocks</th>
                  <th className="px-3 py-2 text-right font-medium">Farmers</th>
                  <th className="px-3 py-2 text-right font-medium">FPOs</th>
                  <th className="px-3 py-2 text-right font-medium">Stores</th>
                  <th className="px-3 py-2 text-right font-medium">Mandis</th>
                  <th className="px-3 py-2 text-right font-medium">Land (Acres)</th>
                  <th className="px-4 py-2 text-right font-medium">Surplus (Qtl)</th>
                </tr>
              </thead>
              <tbody>
                {(features?.districts ?? []).map((d) => (
                  <tr
                    key={d.key}
                    onClick={() => selectDistrict(d)}
                    className={cn(
                      'cursor-pointer border-b border-ink-100 hover:bg-haldi-50/50',
                      focusedDistrict?.key === d.key && 'bg-haldi-50/80',
                    )}
                  >
                    <td className="px-4 py-2 font-medium text-neel-900">
                      <span className="inline-flex items-center gap-1"><MapPin className="size-3 text-neel-600" aria-hidden /> {d.name}</span>
                    </td>
                    <td className="px-3 py-2 text-ink-600">{STATE_NAME[d.stateCode]}</td>
                    <td className="px-3 py-2 text-ink-600">
                      {[...d.cities, ...d.blocks].slice(0, 4).join(', ') || '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums">{d.farmersCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{d.fposCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{d.storesCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{d.mandisCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatNumber(d.totalAcres)}</td>
                    <td className="px-4 py-2 text-right font-medium tabular-nums">{formatNumber(d.surplusQuintal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {distTab === 'cities' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-ink-200 bg-paper-50 text-ink-500">
                  <th className="px-4 py-2 font-medium">City / Town</th>
                  <th className="px-3 py-2 font-medium">District &amp; State</th>
                  <th className="px-3 py-2 font-medium">Role in Network</th>
                  <th className="px-3 py-2 font-medium">Pincodes</th>
                  <th className="px-3 py-2 text-right font-medium">Stores</th>
                  <th className="px-3 py-2 text-right font-medium">Delivery Zones</th>
                  <th className="px-3 py-2 text-right font-medium">Mandis</th>
                  <th className="px-4 py-2 text-right font-medium">Leads (Live/Waitlist)</th>
                </tr>
              </thead>
              <tbody>
                {(features?.cities ?? []).map((c) => {
                  const style = CITY_KIND_STYLE[c.kind];
                  return (
                    <tr
                      key={c.key}
                      onClick={() => selectCity(c)}
                      className={cn(
                        'cursor-pointer border-b border-ink-100 hover:bg-haldi-50/50',
                        focusedCity?.key === c.key && 'bg-haldi-50/80',
                      )}
                    >
                      <td className="px-4 py-2 font-medium text-neel-900">{c.name}</td>
                      <td className="px-3 py-2 text-ink-600">{c.district}, {STATE_NAME[c.stateCode]}</td>
                      <td className="px-3 py-2"><Badge tone={style.badgeTone}>{style.label}</Badge></td>
                      <td className="px-3 py-2 tabular-nums text-ink-600">{c.pincodes.join(', ') || '—'}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.operationalStores}/{c.storesCount}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.liveZonesCount}/{c.deliveryZonesCount}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.mandisCount}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{c.leadsCount} ({c.serviceableLeads}/{c.waitlistLeads})</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <span className="sr-only">{FPO_QUALITY_BANDS.join(',')}</span>
    </div>
  );
}
