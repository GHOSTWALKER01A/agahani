'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import type { PublicNetwork, PublicNetworkDistrict, ServiceabilityResult } from '@agahani/shared';
import { LOCAL_DELIVERY_ZONES } from '@/lib/api';
import {
  BIHAR_JHARKHAND_DISTRICTS,
  JAMSHEDPUR_HUB,
  MAJOR_RIVERS,
  buildVoronoiCells,
  haversineKm,
  lookupDistrictGeo,
} from '@/lib/geo-districts';
import { useLocale } from '@/lib/i18n';
import { useSiteActions } from '@/components/site-provider';
import { IconArrowRight, IconPin } from '@/components/icons';

interface AreasSectionProps {
  network: PublicNetwork;
}

interface GeoFeature {
  type: 'Feature';
  properties: { code: string; name: string };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

interface GeoCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

// Equirectangular projection calibrated for Bihar & Jharkhand (83.0–88.6E, 21.8–27.7N)
const MAP_W = 500;
const MAP_H = 440;
const LNG_MIN = 83.0;
const LNG_MAX = 88.6;
const LAT_MIN = 21.8;
const LAT_MAX = 27.7;
const PAD_X = 24;
const PAD_Y = 22;

function project(lng: number, lat: number): [number, number] {
  const x = ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * (MAP_W - PAD_X * 2) + PAD_X;
  const y = MAP_H - (((lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * (MAP_H - PAD_Y * 2) + PAD_Y);
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function ringToPath(ring: number[][]): string {
  return (
    ring
      .map(([lng, lat], idx) => {
        const [x, y] = project(lng!, lat!);
        return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
      })
      .join(' ') + ' Z'
  );
}

function featureToPath(f: GeoFeature): string {
  if (f.geometry.type === 'Polygon') {
    return (f.geometry.coordinates as number[][][]).map(ringToPath).join(' ');
  }
  return (f.geometry.coordinates as number[][][][])
    .flatMap((poly) => poly.map(ringToPath))
    .join(' ');
}

function pointsToCurvePath(points: [number, number][]): string {
  return points
    .map(([lng, lat], idx) => {
      const [x, y] = project(lng, lat);
      return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
    })
    .join(' ');
}

function corridorArcPath(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  // Gentle eastward/upward curve offset proportional to segment length
  const cx = mx - dy * 0.14;
  const cy = my + dx * 0.08;
  return `M${x1},${y1} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2},${y2}`;
}

export function AreasSection({ network }: AreasSectionProps) {
  const { locale, t } = useLocale();
  const { openLeadPopup } = useSiteActions();
  const mapUid = useId().replace(/:/g, '');

  const [geo, setGeo] = useState<GeoCollection | null>(null);
  const [stateFilter, setStateFilter] = useState<'ALL' | 'BR' | 'JH'>('ALL');
  const [hoveredDistrict, setHoveredDistrict] = useState<{ name: string; stateCode: string } | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<PublicNetworkDistrict | null>(network.districts[0] ?? null);

  const [pincode, setPincode] = useState('');
  const [pinResult, setPinResult] = useState<ServiceabilityResult | null>(null);
  const [pinChecking, setPinChecking] = useState(false);

  useEffect(() => {
    fetch('/geo/bihar-jharkhand.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: GeoCollection | null) => {
        if (d) setGeo(d);
      })
      .catch(() => undefined);
  }, []);

  const statePaths = useMemo(() => {
    if (!geo) return [];
    return geo.features.map((f) => ({
      code: f.properties.code as 'BR' | 'JH',
      name: f.properties.name,
      d: featureToPath(f),
    }));
  }, [geo]);

  const districtCells = useMemo(() => {
    const buildForState = (stateCode: 'BR' | 'JH') => {
      const sites = BIHAR_JHARKHAND_DISTRICTS.filter((d) => d.stateCode === stateCode).map((d) => {
        const [x, y] = project(d.lng, d.lat);
        return { name: d.name, x, y };
      });
      return buildVoronoiCells(sites, MAP_W, MAP_H);
    };
    return {
      BR: buildForState('BR'),
      JH: buildForState('JH'),
    };
  }, []);

  const activeByName = useMemo(() => {
    const map = new Map<string, PublicNetworkDistrict>();
    for (const d of network.districts) {
      map.set(d.district.trim().toLowerCase(), d);
    }
    return map;
  }, [network.districts]);

  const filteredDistricts = useMemo(() => {
    if (stateFilter === 'ALL') return network.districts;
    return network.districts.filter((d) => d.stateCode === stateFilter);
  }, [network.districts, stateFilter]);

  useEffect(() => {
    if (filteredDistricts.length === 0) return;
    if (!selectedDistrict || !filteredDistricts.some((d) => d.district === selectedDistrict.district)) {
      setSelectedDistrict(filteredDistricts[0] ?? null);
    }
  }, [filteredDistricts, selectedDistrict]);

  const [hubX, hubY] = project(JAMSHEDPUR_HUB.lng, JAMSHEDPUR_HUB.lat);

  const checkPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pincode.replace(/\D/g, '');
    if (clean.length !== 6) return;
    setPinChecking(true);
    try {
      const res = await fetch(`/backend/public/serviceability?pincode=${clean}`);
      if (!res.ok) throw new Error('offline');
      const data = (await res.json()) as ServiceabilityResult;
      setPinResult(data);
    } catch {
      const local = LOCAL_DELIVERY_ZONES[clean] ?? {
        pincode: clean,
        serviceable: false,
        status: 'WAITLIST' as const,
        city: '',
        state: '',
        locality: null,
        localities: [],
        deliveryDays: [],
        nextDeliveryDay: null,
        orderCutoff: null,
        minimumOrderInr: null,
        deliveryFeeInr: null,
        messageEn: `We’re not in ${clean} yet. Leave your details and we’ll tell you the day we arrive.`,
        messageHi: `हम अभी ${clean} में नहीं पहुंचे हैं। अपना विवरण छोड़ें, शुरू होते ही हम आपको बताएंगे।`,
      };
      setPinResult(local);
    } finally {
      setPinChecking(false);
    }
  };

  return (
    <section id="areas" className="border-t border-ink-200 bg-paper-50 py-14 lg:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl text-neel-900 sm:text-4xl">
            {t('Where it is grown, and whether we deliver to you', 'कहाँ उगाया जाता है, और कहाँ डिलीवरी होती है')}
          </h2>
          <p className="mt-2 text-base text-ink-600">
            {t(
              'Both sides read live records from our operations ledger: only districts at Sampling stage or beyond appear on the map.',
              'दोनों हिस्से हमारे लाइव रिकॉर्ड से जुड़े हैं: मानचित्र पर केवल वे जिले दिखते हैं जहाँ से सैंपलिंग या खरीद शुरू हो चुकी है।',
            )}
          </p>
        </div>

        <div className="mt-9 grid gap-8 lg:grid-cols-2">
          {/* Left half: Detailed Bihar & Jharkhand District-Lined Map + District Lineup */}
          <div className="flex flex-col justify-between rounded-2xl border border-ink-200 bg-white p-5 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-semibold text-neel-900">{t('Where it’s grown', 'जहाँ फसल उगाई जाती है')}</h3>
                <div className="inline-flex rounded-lg border border-ink-200 bg-paper-50 p-0.5 text-xs font-medium" role="group" aria-label={t('Filter map by state', 'राज्य चुनें')}>
                  {(['ALL', 'BR', 'JH'] as const).map((code) => {
                    const count =
                      code === 'ALL'
                        ? network.districts.length
                        : network.districts.filter((d) => d.stateCode === code).length;
                    const label =
                      code === 'ALL' ? t('All', 'सभी') : code === 'BR' ? t('Bihar', 'बिहार') : t('Jharkhand', 'झारखंड');
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setStateFilter(code)}
                        aria-pressed={stateFilter === code}
                        className={`rounded-md px-2.5 py-1 tabular-nums transition-colors ${
                          stateFilter === code ? 'bg-neel-900 text-white' : 'text-ink-700 hover:text-neel-900'
                        }`}
                      >
                        {label} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-1 text-sm text-ink-600">
                {t(
                  'All 62 districts across Bihar & Jharkhand are outlined. Tap any active sourcing district on the map or in the lineup below.',
                  'बिहार और झारखंड के सभी 62 जिलों की सीमाएं दिखाई गई हैं। मानचित्र या नीचे की सूची से किसी भी जिले को चुनें।',
                )}
              </p>

              <div className="relative mt-4 overflow-hidden rounded-xl border border-ink-100 bg-paper-50 p-2">
                <svg
                  viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                  className="h-auto w-full"
                  role="img"
                  aria-label={t('Detailed district map of Bihar and Jharkhand showing Agahani sourcing districts', 'अगहनी के स्रोत जिलों का विस्तृत बिहार और झारखंड मानचित्र')}
                >
                  <defs>
                    {statePaths.map((s) => (
                      <clipPath key={`clip-${s.code}`} id={`clip-${mapUid}-${s.code}`}>
                        <path d={s.d} />
                      </clipPath>
                    ))}
                  </defs>

                  {/* Mithila double-border frame inside map */}
                  <rect x="6" y="6" width={MAP_W - 12} height={MAP_H - 12} fill="none" stroke="#1F2E5A" strokeWidth="1.2" strokeOpacity="0.25" />
                  <rect x="11" y="11" width={MAP_W - 22} height={MAP_H - 22} fill="none" stroke="#E0A21B" strokeWidth="0.9" strokeOpacity="0.6" />

                  {/* Cartographic lat/lng graticule */}
                  {[84, 85, 86, 87, 88].map((lng) => {
                    const [gx] = project(lng, LAT_MIN);
                    return (
                      <g key={`lng-${lng}`}>
                        <line x1={gx} y1={PAD_Y} x2={gx} y2={MAP_H - PAD_Y} stroke="#1F2E5A" strokeWidth="0.6" strokeOpacity="0.09" strokeDasharray="3 3" />
                        <text x={gx} y={MAP_H - 14} textAnchor="middle" fontSize="8.5" fill="#1F2E5A" fillOpacity="0.4" className="tabular-nums">
                          {lng}°E
                        </text>
                      </g>
                    );
                  })}
                  {[23, 24, 25, 26, 27].map((lat) => {
                    const [, gy] = project(LNG_MIN, lat);
                    return (
                      <g key={`lat-${lat}`}>
                        <line x1={PAD_X} y1={gy} x2={MAP_W - PAD_X} y2={gy} stroke="#1F2E5A" strokeWidth="0.6" strokeOpacity="0.09" strokeDasharray="3 3" />
                        <text x={15} y={gy + 3} fontSize="8.5" fill="#1F2E5A" fillOpacity="0.4" className="tabular-nums">
                          {lat}°N
                        </text>
                      </g>
                    );
                  })}

                  {/* Base state fills */}
                  {statePaths.map((s) => {
                    const dimmed = stateFilter !== 'ALL' && stateFilter !== s.code;
                    return (
                      <path
                        key={s.code}
                        d={s.d}
                        fill={s.code === 'BR' ? '#FDF7E7' : '#F1F3F9'}
                        fillOpacity={dimmed ? 0.35 : 1}
                        stroke="none"
                      />
                    );
                  })}

                  {/* District Voronoi tessellation clipped cleanly to Bihar & Jharkhand borders */}
                  {statePaths.map((s) => {
                    const cells = districtCells[s.code];
                    const dimmedState = stateFilter !== 'ALL' && stateFilter !== s.code;
                    return (
                      <g key={`districts-${s.code}`} clipPath={`url(#clip-${mapUid}-${s.code})`} opacity={dimmedState ? 0.3 : 1}>
                        {cells.map((cell) => {
                          const activeData = activeByName.get(cell.name.toLowerCase());
                          const isSelected = selectedDistrict?.district.toLowerCase() === cell.name.toLowerCase();
                          const isHovered = hoveredDistrict?.name === cell.name && hoveredDistrict.stateCode === s.code;
                          const fill = isSelected
                            ? '#E9B53E'
                            : activeData
                              ? '#FAEDC6'
                              : isHovered
                                ? '#E2E7F2'
                                : 'transparent';
                          return (
                            <path
                              key={`${s.code}-${cell.name}`}
                              d={cell.path}
                              fill={fill}
                              fillOpacity={isSelected ? 0.55 : activeData ? 0.8 : isHovered ? 0.65 : 1}
                              stroke="#1F2E5A"
                              strokeWidth={isSelected ? 1.15 : 0.65}
                              strokeOpacity={isSelected ? 0.65 : 0.22}
                              className={activeData ? 'cursor-pointer transition-colors' : 'transition-colors'}
                              onMouseEnter={() => setHoveredDistrict({ name: cell.name, stateCode: s.code })}
                              onMouseLeave={() => setHoveredDistrict(null)}
                              onClick={() => {
                                if (activeData) setSelectedDistrict(activeData);
                              }}
                            />
                          );
                        })}
                      </g>
                    );
                  })}

                  {/* Major rivers for regional orientation */}
                  {MAJOR_RIVERS.map((r) => (
                    <path
                      key={r.name}
                      d={pointsToCurvePath(r.points)}
                      fill="none"
                      stroke="#6C9AC4"
                      strokeWidth={r.name === 'Ganga' ? 2.2 : 1.3}
                      strokeOpacity={0.55}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="pointer-events-none"
                    />
                  ))}
                  {(() => {
                    const [rx, ry] = project(85.95, 25.43);
                    return (
                      <text x={rx} y={ry - 4} fontSize="8.5" fontStyle="italic" fill="#46739E" fillOpacity="0.8" className="pointer-events-none">
                        R. Ganga
                      </text>
                    );
                  })()}

                  {/* Crisp state outlines */}
                  {statePaths.map((s) => (
                    <path
                      key={`outline-${s.code}`}
                      d={s.d}
                      fill="none"
                      stroke="#1F2E5A"
                      strokeWidth="1.8"
                      strokeOpacity={stateFilter !== 'ALL' && stateFilter !== s.code ? 0.35 : 0.9}
                      strokeLinejoin="round"
                      className="pointer-events-none"
                    />
                  ))}

                  {/* State watermarks */}
                  <text x="155" y="106" fontSize="11" fontWeight="700" letterSpacing="2" fill="#1F2E5A" fillOpacity="0.38" className="pointer-events-none">
                    BIHAR · 38 DISTRICTS
                  </text>
                  <text x="242" y="330" fontSize="11" fontWeight="700" letterSpacing="2" fill="#1F2E5A" fillOpacity="0.38" className="pointer-events-none">
                    JHARKHAND · 24 DISTRICTS
                  </text>

                  {/* Supply corridors from active sourcing districts -> Jamshedpur Hub */}
                  {filteredDistricts.map((d) => {
                    const geoPt = lookupDistrictGeo(d.district, d.stateCode);
                    if (!geoPt) return null;
                    const [cx, cy] = project(geoPt.lng, geoPt.lat);
                    const isSelected = selectedDistrict?.district === d.district;
                    return (
                      <path
                        key={`corridor-${d.stateCode}-${d.district}`}
                        d={corridorArcPath(cx, cy, hubX, hubY)}
                        fill="none"
                        stroke={isSelected ? '#C2321E' : '#1F2E5A'}
                        strokeWidth={isSelected ? 1.9 : 1}
                        strokeOpacity={isSelected ? 0.85 : 0.25}
                        strokeDasharray={isSelected ? '5 3' : '2 3'}
                        className="pointer-events-none"
                      />
                    );
                  })}

                  {/* Jamshedpur hub square */}
                  <g>
                    <circle cx={hubX} cy={hubY} r="10" fill="#E0A21B" fillOpacity="0.22" />
                    <rect x={hubX - 5} y={hubY - 5} width="10" height="10" rx="1.5" fill="#E0A21B" stroke="#1F2E5A" strokeWidth="1.6" />
                    <text x={hubX - 9} y={hubY + 17} textAnchor="end" fontSize="10.5" fontWeight="700" fill="#1F2E5A">
                      {t('Jamshedpur Hub', 'जमशेदपुर हब')}
                    </text>
                  </g>

                  {/* Sourcing district dots with smart collision-free labels */}
                  {filteredDistricts.map((d) => {
                    const geoPt = lookupDistrictGeo(d.district, d.stateCode);
                    if (!geoPt) return null;
                    const [cx, cy] = project(geoPt.lng, geoPt.lat);
                    const isSelected = selectedDistrict?.district === d.district;
                    const align = geoPt.labelAlign ?? 'right';
                    const lx = align === 'left' ? cx - 10 : align === 'right' ? cx + 10 : cx;
                    const ly = align === 'top' ? cy - 11 : align === 'bottom' ? cy + 16 : cy + 4;
                    const anchor = align === 'left' ? 'end' : align === 'right' ? 'start' : 'middle';

                    return (
                      <g key={`${d.stateCode}-${d.district}`}>
                        {isSelected && <circle cx={cx} cy={cy} r="13.5" fill="#C2321E" fillOpacity="0.2" />}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isSelected ? 7 : 5.5}
                          fill={isSelected ? '#C2321E' : '#1F2E5A'}
                          stroke="#FFFFFF"
                          strokeWidth="1.8"
                          className="cursor-pointer"
                          tabIndex={0}
                          role="button"
                          aria-label={`${d.district}: ${d.fpos} FPOs, ${d.members} farmers`}
                          aria-pressed={isSelected}
                          onMouseEnter={() => setHoveredDistrict({ name: d.district, stateCode: d.stateCode })}
                          onMouseLeave={() => setHoveredDistrict(null)}
                          onClick={() => setSelectedDistrict(d)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedDistrict(d);
                            }
                          }}
                        />
                        <text
                          x={lx}
                          y={ly}
                          textAnchor={anchor}
                          fontSize="11"
                          fontWeight={isSelected ? '700' : '600'}
                          fill={isSelected ? '#9C2716' : '#2A211C'}
                          stroke="#FAF8F4"
                          strokeWidth="2.8"
                          paintOrder="stroke"
                          className="pointer-events-none"
                        >
                          {d.district}
                        </text>
                      </g>
                    );
                  })}

                  {/* North compass rose (top-right inside Mithila frame) */}
                  <g transform={`translate(${MAP_W - 36}, 36)`} className="pointer-events-none">
                    <circle cx="0" cy="0" r="11" fill="#FAF8F4" fillOpacity="0.85" stroke="#1F2E5A" strokeWidth="0.9" strokeOpacity="0.35" />
                    <path d="M0 -7 L3 1 L0 -1 L-3 1 Z" fill="#C2321E" />
                    <path d="M0 7 L3 1 L0 -1 L-3 1 Z" fill="#1F2E5A" fillOpacity="0.3" />
                    <text x="0" y="9.5" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#1F2E5A">
                      N
                    </text>
                  </g>
                </svg>

                {/* Live district hover readout + compact legend */}
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-ink-200/70 px-2 pt-2 text-[11px] text-ink-600">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2.5 rounded-full bg-sindoor-600" />
                      {t('Selected', 'चयनित')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2.5 rounded-full bg-neel-900" />
                      {t('Active sourcing', 'सक्रिय स्रोत')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2.5 rounded-[2px] border border-neel-900 bg-haldi-500" />
                      {t('Store hub', 'स्टोर हब')}
                    </span>
                  </div>
                  <span className="font-medium text-neel-900 tabular-nums">
                    {hoveredDistrict
                      ? (() => {
                          const match = activeByName.get(hoveredDistrict.name.toLowerCase());
                          return match
                            ? `${hoveredDistrict.name} (${hoveredDistrict.stateCode}): ${match.fpos} FPO · ${match.members.toLocaleString('en-IN')}`
                            : `${hoveredDistrict.name} (${hoveredDistrict.stateCode}) · ${t('Not onboarded yet', 'अभी जुड़ा नहीं')}`;
                        })()
                      : t('Hover any district border', 'किसी भी जिले पर होवर करें')}
                  </span>
                </div>
              </div>

              {/* District Lineup Roster */}
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-ink-500">
                    {t('Active district lineup', 'सक्रिय जिलों की सूची')}
                  </span>
                  <span className="text-ink-500 tabular-nums">
                    {filteredDistricts.length} {t('districts', 'जिले')}
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {filteredDistricts.map((d) => {
                    const isSelected = selectedDistrict?.district === d.district;
                    const geoPt = lookupDistrictGeo(d.district, d.stateCode);
                    const distKm = geoPt
                      ? haversineKm(geoPt.lat, geoPt.lng, JAMSHEDPUR_HUB.lat, JAMSHEDPUR_HUB.lng)
                      : null;
                    const crops = Array.isArray(d.crops) ? d.crops : [];
                    return (
                      <button
                        key={`lineup-${d.stateCode}-${d.district}`}
                        type="button"
                        onClick={() => setSelectedDistrict(d)}
                        aria-pressed={isSelected}
                        className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                          isSelected
                            ? 'border-sindoor-600 bg-sindoor-50/60 ring-1 ring-sindoor-600/30'
                            : 'border-ink-200 bg-paper-50/70 hover:border-neel-400 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-neel-900">{d.district}</span>
                          <div className="flex items-center gap-1.5">
                            {distKm !== null && (
                              <span className="text-[11px] text-ink-500 tabular-nums">~{distKm} km</span>
                            )}
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                d.stateCode === 'BR'
                                  ? 'bg-haldi-100 text-haldi-700'
                                  : 'bg-neel-100 text-neel-800'
                              }`}
                            >
                              {d.stateCode}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 truncate text-xs text-ink-600">
                          {crops.length > 0 ? crops.join(' · ') : t('Staples', 'अनाज')}
                        </p>
                        <p className="mt-1 text-[11px] font-medium text-ink-700 tabular-nums">
                          {d.fpos ?? 0} FPO{(d.fpos ?? 0) === 1 ? '' : 's'} · {(d.members ?? 0).toLocaleString('en-IN')}{' '}
                          {t('farmers', 'किसान')}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {selectedDistrict && (() => {
              const crops = Array.isArray(selectedDistrict.crops) ? selectedDistrict.crops : [];
              const fpos = selectedDistrict.fpos ?? 0;
              const members = selectedDistrict.members ?? 0;
              const geoPt = lookupDistrictGeo(selectedDistrict.district, selectedDistrict.stateCode);
              const distKm = geoPt
                ? haversineKm(geoPt.lat, geoPt.lng, JAMSHEDPUR_HUB.lat, JAMSHEDPUR_HUB.lng)
                : null;
              return (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neel-200 bg-neel-50 p-4">
                  <div>
                    <p className="font-semibold text-neel-900">
                      {selectedDistrict.district}, {selectedDistrict.stateCode === 'BR' ? t('Bihar', 'बिहार') : t('Jharkhand', 'झारखंड')}
                      {distKm !== null && (
                        <span className="ml-2 text-xs font-normal text-ink-600 tabular-nums">
                          · ~{distKm} km {t('to Jamshedpur', 'जमशेदपुर से')}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-700">
                      {crops.length > 0 && <>{crops.join(' · ')} — </>}
                      <span className="tabular-nums">
                        {fpos} FPO{fpos === 1 ? '' : 's'}, {members.toLocaleString('en-IN')}{' '}
                        {t('member farmers', 'सदस्य किसान')}
                      </span>
                    </p>
                  </div>
                  <Link
                    href={`/farmers?district=${encodeURIComponent(selectedDistrict.district)}`}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-neel-900 underline underline-offset-4"
                  >
                    <span>{t('Farmer stories', 'किसान कहानियाँ')}</span>
                    <IconArrowRight className="size-4" />
                  </Link>
                </div>
              );
            })()}
          </div>

          {/* Right half: Jamshedpur Delivery Zones + Pincode Checker */}
          <div className="flex flex-col justify-between rounded-2xl border border-ink-200 bg-white p-5 sm:p-6">
            <div>
              <h3 className="text-xl font-semibold text-neel-900">{t('Where we deliver', 'जहाँ हम डिलीवरी करते हैं')}</h3>
              <p className="mt-1 text-sm text-ink-600">
                {t(
                  'Currently serving Jamshedpur’s Kadma–Sonari corridor on fixed days set by operations.',
                  'अभी जमशेदपुर के कदमा–सोनारी क्षेत्र में तय दिनों पर डिलीवरी की जा रही है।',
                )}
              </p>

              {/* Jamshedpur delivery corridor schematic */}
              <div className="mt-4 rounded-xl border border-ink-100 bg-paper-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs">
                  <span className="font-semibold text-neel-900">{t('Jamshedpur delivery zones', 'जमशेदपुर डिलीवरी क्षेत्र')}</span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-dhaan-700">
                      <span className="size-2.5 rounded-full bg-dhaan-600" />
                      {t('Live', 'चालू')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-haldi-700">
                      <span className="size-2.5 rounded-full border-2 border-haldi-500 bg-white" />
                      {t('Coming soon', 'जल्द शुरू')}
                    </span>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { locality: t('Kadma', 'कदमा'), pin: '831005', live: true, days: t('Tue & Fri', 'मंगल, शुक्र'), min: '₹250' },
                    { locality: t('Sonari', 'सोनारी'), pin: '831011', live: true, days: t('Tue & Fri', 'मंगल, शुक्र'), min: '₹250' },
                    { locality: t('Bistupur', 'बिष्टुपुर'), pin: '831001', live: false, days: t('Opening next', 'अगला क्षेत्र'), min: '—' },
                  ].map((z) => (
                    <div
                      key={z.pin}
                      className={`rounded-lg border p-3.5 ${
                        z.live ? 'border-dhaan-200 bg-dhaan-50/70' : 'border-dashed border-haldi-500 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink-900">{z.locality}</span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            z.live ? 'bg-dhaan-600 text-white' : 'bg-haldi-100 text-haldi-700'
                          }`}
                        >
                          {z.live ? t('Live', 'चालू') : t('Soon', 'जल्द')}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-ink-700 tabular-nums">{z.pin}</p>
                      <p className="mt-1 text-xs text-ink-600">{z.days} · Min {z.min}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live 6-digit Pincode Box */}
              <form onSubmit={checkPincode} className="mt-5">
                <label htmlFor="area-pincode" className="block text-sm font-semibold text-neel-900">
                  {t('Check your 6-digit pincode', 'अपना 6 अंकों का पिनकोड जांचें')}
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="area-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="831011"
                    className="h-12 w-full rounded-lg border border-ink-300 bg-white px-3.5 text-base tabular-nums text-ink-900 placeholder:text-ink-500 focus:border-neel-800 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={pincode.length !== 6 || pinChecking}
                    className="btn-press inline-flex h-12 shrink-0 items-center gap-1.5 rounded-lg bg-neel-900 px-5 text-sm font-semibold text-white hover:bg-neel-800 disabled:opacity-50"
                  >
                    <IconPin className="size-4 text-haldi-400" />
                    <span>{pinChecking ? t('Checking…', 'जांच…') : t('Check', 'जांचें')}</span>
                  </button>
                </div>
              </form>
            </div>

            {pinResult ? (
              <div
                role="status"
                className={`mt-5 rounded-xl border p-4 ${
                  pinResult.serviceable ? 'border-dhaan-200 bg-dhaan-50' : 'border-haldi-200 bg-haldi-50'
                }`}
              >
                <p className="text-sm font-semibold text-ink-900">
                  {locale === 'hi' ? pinResult.messageHi : pinResult.messageEn}
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() =>
                      openLeadPopup({
                        prefillPincode: pinResult.pincode,
                        initialStep: pinResult.serviceable ? 2 : 1,
                        source: pinResult.serviceable ? 'POPUP' : 'WAITLIST',
                      })
                    }
                    className="btn-press inline-flex h-10 items-center gap-1.5 rounded-lg bg-haldi-500 px-4 text-sm font-semibold text-neel-950 hover:bg-haldi-400"
                  >
                    <span>
                      {pinResult.serviceable
                        ? t('Order for this pincode', 'इस पिनकोड के लिए ऑर्डर करें')
                        : t('Leave details for waitlist', 'प्रतीक्षा सूची में जुड़ें')}
                    </span>
                    <IconArrowRight className="size-4" />
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-5 text-xs text-ink-500">
                {t(
                  'Try 831005 (Kadma), 831011 (Sonari), 831001 (Bistupur) or any 6-digit pincode.',
                  'उदाहरण: 831005 (कदमा), 831011 (सोनारी), 831001 (बिष्टुपुर) या अपना पिनकोड डालें।',
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
