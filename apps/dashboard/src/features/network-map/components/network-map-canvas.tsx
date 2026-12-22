'use client';

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Compass, Layers, LoaderCircle, Maximize2, Minus, Plus, Satellite, X } from 'lucide-react';
import { SOURCING_BELT, STATE_NAME, formatNumber, humanize } from '@agahani/shared';
import { cn } from '@/core/utils/cn';
import {
  CITY_KIND_STYLE,
  LAYER_OPTIONS,
  MAP_HEIGHT,
  MAP_WIDTH,
  QUALITY_COLOUR,
  SEGMENT_COLOUR,
} from './network-map-constants';
import type { NetworkMapState } from './use-network-map';

export function NetworkMapCanvas({ m }: { m: NetworkMapState }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; moved: number } | null>(null);
  const [hoverTip, setHoverTip] = useState<{
    x: number;
    y: number;
    title: string;
    subtitle: string;
    detail?: string;
  } | null>(null);

  const googleKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const { transform: t, fc, projection, path, features, layers, effectiveBasemap, zoomAt } = m;

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const cx = ((e.clientX - r.left) / r.width) * MAP_WIDTH;
      const cy = ((e.clientY - r.top) / r.height) * MAP_HEIGHT;
      zoomAt(e.deltaY < 0 ? 1.28 : 0.78, cx, cy);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // fc: the <svg> only exists once the geo file has loaded, so re-bind then.
  }, [zoomAt, fc]);

  const showHover = (
    e: ReactMouseEvent<SVGElement>,
    title: string,
    subtitle: string,
    detail?: string,
  ) => {
    if (!wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    setHoverTip({ x: e.clientX - r.left, y: e.clientY - r.top, title, subtitle, detail });
  };

  const clusterMode = (features?.farmers.length ?? 0) > 150 && t.k < 8;
  const maxDistrictCount = Math.max(
    1,
    ...(features?.districts ?? []).map((d) => d.farmersCount + d.storesCount * 3),
  );

  return (
    <div
      ref={wrapRef}
      className={cn(
        'relative overflow-hidden rounded-xl border border-ink-200 shadow-xs transition-colors',
        effectiveBasemap === 'satellite' ? 'bg-[#17211C]' : 'bg-[#EFE9DC]',
      )}
    >
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => m.setShowLayerMenu((v) => !v)}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ink-300 bg-white/95 px-2.5 text-xs font-medium text-ink-800 shadow-xs hover:bg-white"
        >
          <Layers className="size-3.5 text-neel-700" aria-hidden />
          Layers ({Object.values(layers).filter(Boolean).length}/13)
        </button>
        <button
          type="button"
          onClick={() => m.setBasemap((b) => (b === 'satellite' ? 'road' : 'satellite'))}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ink-300 bg-white/95 px-2.5 text-xs font-medium text-ink-800 shadow-xs hover:bg-white"
        >
          <Satellite className="size-3.5 text-neel-700" aria-hidden />
          {effectiveBasemap === 'satellite' ? 'Satellite + Labels' : 'Atlas view'}
        </button>
        <button
          type="button"
          onClick={m.fitAllIndia}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-ink-300 bg-white/95 px-2.5 text-xs font-medium text-ink-800 shadow-xs hover:bg-white"
        >
          <Maximize2 className="size-3.5" aria-hidden /> All India
        </button>
        <button
          type="button"
          onClick={() => m.fitToStates(SOURCING_BELT)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-ink-300 bg-white/95 px-2.5 text-xs font-medium text-ink-800 shadow-xs hover:bg-white"
        >
          <Compass className="size-3.5 text-dhaan-700" aria-hidden /> Sourcing Belt
        </button>
        {(['JH', 'BR'] as const).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => {
              m.setStateCode(code);
              m.fitToStates([code]);
            }}
            className={cn(
              'inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-medium shadow-xs',
              m.stateCode === code
                ? 'border-neel-800 bg-neel-800 text-white'
                : 'border-ink-300 bg-white/95 text-ink-800 hover:bg-white',
            )}
          >
            {code === 'JH' ? 'Jharkhand' : 'Bihar'}
          </button>
        ))}
        {m.isFetching && (
          <span className="inline-flex h-8 items-center gap-1 rounded-md bg-white/90 px-2.5 text-xs text-ink-600 shadow-xs">
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> Loading region
          </span>
        )}
      </div>

      {m.showLayerMenu && (
        <div className="absolute top-13 left-3 z-20 w-64 rounded-lg border border-ink-200 bg-white p-3 text-xs shadow-lg">
          <div className="mb-2 flex items-center justify-between font-semibold text-ink-900">
            <span>Regional &amp; Field Layers</span>
            <button
              type="button"
              onClick={() => m.setShowLayerMenu(false)}
              aria-label="Close layer menu"
            >
              <X className="size-3.5" />
            </button>
          </div>
          {LAYER_OPTIONS.map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center gap-2 py-1 text-ink-700 hover:text-ink-950"
            >
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={(e) => m.setLayers((prev) => ({ ...prev, [key]: e.target.checked }))}
                className="rounded border-ink-300"
              />
              {label}
            </label>
          ))}
        </div>
      )}

      <div className="absolute right-3 bottom-12 z-10 flex flex-col overflow-hidden rounded-md border border-ink-300 bg-white/95 shadow-xs">
        <button
          type="button"
          onClick={() => m.zoomAt(1.4)}
          className="border-b border-ink-200 p-2 hover:bg-ink-50"
          aria-label="Zoom in"
        >
          <Plus className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => m.zoomAt(0.7)}
          className="p-2 hover:bg-ink-50"
          aria-label="Zoom out"
        >
          <Minus className="size-4" />
        </button>
      </div>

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

      <svg
        ref={svgRef}
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        className="h-[520px] w-full touch-none select-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          drag.current = { px: e.clientX, py: e.clientY, moved: 0 };
        }}
        onPointerMove={(e) => {
          if (!drag.current || !svgRef.current) return;
          // Released outside the map (no pointerup reached us): stop panning on plain hover.
          if ((e.buttons & 1) === 0) {
            drag.current = null;
            return;
          }
          const r = svgRef.current.getBoundingClientRect();
          const dx = ((e.clientX - drag.current.px) / r.width) * MAP_WIDTH;
          const dy = ((e.clientY - drag.current.py) / r.height) * MAP_HEIGHT;
          drag.current.moved += Math.hypot(dx, dy);
          drag.current.px = e.clientX;
          drag.current.py = e.clientY;
          setHoverTip(null);
          m.setTransform((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
        }}
        onPointerUp={() => {
          // Cleared after the click handlers run, so they can tell a drag from a tap.
          setTimeout(() => (drag.current = null), 0);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onPointerLeave={() => setHoverTip(null)}
      >
        {effectiveBasemap === 'satellite' && (
          <defs>
            <pattern id="satGrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
        )}
        {effectiveBasemap === 'satellite' && (
          <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#satGrid)" />
        )}

        <g transform={`translate(${t.x}, ${t.y}) scale(${t.k})`}>
          {layers.borders &&
            fc?.features.map((feat) => {
              const code = feat.properties.code;
              const summary = m.stateSummaryByCode.get(code);
              const isBelt = SOURCING_BELT.includes(code);
              const isSelectedState = m.stateCode === code;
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
                  stroke={
                    isSelectedState
                      ? '#D98A1B'
                      : effectiveBasemap === 'satellite'
                        ? 'rgba(255,255,255,0.34)'
                        : '#B8AF9F'
                  }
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
                    m.setStateCode(code);
                    m.setDistrict('');
                    m.setCity('');
                    m.setFocusedDistrict(null);
                    m.setFocusedCity(null);
                    m.fitToStates([code]);
                  }}
                />
              );
            })}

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

          {layers.districts &&
            projection &&
            features?.districts.map((d) => {
              const xy = projection([d.centroidLng, d.centroidLat]);
              if (!xy) return null;
              const weight = d.farmersCount + d.fposCount * 2 + d.storesCount * 3;
              const radius = (8 + (weight / maxDistrictCount) * 16) / Math.pow(t.k, 0.72);
              const isFocused =
                m.focusedDistrict?.key === d.key ||
                m.district.toLowerCase() === d.name.toLowerCase();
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
                    m.selectDistrict(d);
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
                    showHover(
                      e,
                      `Pincode ${z.pincode} — ${z.locality}`,
                      `${z.city}, ${STATE_NAME[z.stateCode]}`,
                      `Zone status: ${z.status}`,
                    )
                  }
                  onMouseLeave={() => setHoverTip(null)}
                />
              );
            })}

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
                      m.setFocusedDistrict(null);
                      m.setFocusedCity(null);
                      m.setSelectedFarmer(hit);
                    }
                  }}
                />
              );
            })}

          {layers.farmers &&
            projection &&
            features?.farmers.map((f, idx) => {
              if (clusterMode && idx % 3 !== 0) return null;
              const xy = projection([f.longitude, f.latitude]);
              if (!xy) return null;
              const selected = m.selectedFarmer?.id === f.id;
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
                    showHover(
                      e,
                      f.name,
                      `${f.village}, ${f.block}, ${f.district}`,
                      `${humanize(f.segment)} · ${f.declaredLandAcres} ac`,
                    )
                  }
                  onMouseLeave={() => setHoverTip(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    m.setFocusedDistrict(null);
                    m.setFocusedCity(null);
                    m.setSelectedFarmer(f);
                  }}
                />
              );
            })}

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
                    showHover(
                      e,
                      fp.name,
                      `${fp.district}, ${STATE_NAME[fp.stateCode]}`,
                      `${fp.totalMembers} members · ${humanize(fp.qualityBand)}`,
                    )
                  }
                  onMouseLeave={() => setHoverTip(null)}
                >
                  <circle
                    r={5.8 / Math.pow(t.k, 0.8)}
                    fill={QUALITY_COLOUR[fp.qualityBand]}
                    stroke="#FFFFFF"
                    strokeWidth={1.4 / Math.pow(t.k, 0.8)}
                  />
                </g>
              );
            })}

          {layers.cities &&
            projection &&
            features?.cities.map((c) => {
              const xy = projection([c.longitude, c.latitude]);
              if (!xy) return null;
              const style = CITY_KIND_STYLE[c.kind];
              const isFocused =
                m.focusedCity?.key === c.key || m.city.toLowerCase() === c.name.toLowerCase();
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
                    m.selectCity(c);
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
                    showHover(
                      e,
                      st.name,
                      `${st.city}, ${st.district} (${STATE_NAME[st.stateCode]})`,
                      `${humanize(st.type)} · ${humanize(st.status)}`,
                    )
                  }
                  onMouseLeave={() => setHoverTip(null)}
                />
              );
            })}

          {layers.mandis &&
            projection &&
            features?.mandis.map((mn) => {
              const xy = projection([mn.longitude, mn.latitude]);
              if (!xy) return null;
              const priceTip = mn.latestPrices
                .map((lp) => `${lp.crop}: ₹${lp.modalInr}`)
                .join(' | ');
              const d = 5.5 / Math.pow(t.k, 0.8);
              return (
                <g
                  key={mn.id}
                  transform={`translate(${xy[0]}, ${xy[1]})`}
                  onMouseMove={(e) =>
                    showHover(
                      e,
                      mn.name,
                      `${mn.district}, ${STATE_NAME[mn.stateCode]}`,
                      priceTip || 'Agmarknet tracked mandi',
                    )
                  }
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
                  onMouseMove={(e) =>
                    showHover(e, cp.name, `${cp.district}, ${STATE_NAME[cp.stateCode]}`)
                  }
                  onMouseLeave={() => setHoverTip(null)}
                />
              );
            })}

          {layers.stateLabels &&
            fc?.features.map((feat) => {
              const [cx, cy] = path?.centroid(feat) ?? [NaN, NaN];
              if (!Number.isFinite(cx)) return null;
              const code = feat.properties.code;
              const sum = m.stateSummaryByCode.get(code);
              if (
                t.k < 1.8 &&
                !sum &&
                ![
                  'MH',
                  'MP',
                  'RJ',
                  'UP',
                  'GJ',
                  'KA',
                  'AP',
                  'TN',
                  'TS',
                  'OD',
                  'CG',
                  'WB',
                  'BR',
                  'JH',
                  'AS',
                ].includes(code)
              ) {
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

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 bg-white/95 px-3 py-2 text-[11px] text-ink-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full border border-[#1F2E5A] bg-[#1F2E5A]/15" />{' '}
            District cluster
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full border-2 border-[#E0A21B] bg-[#1F2E5A]" /> Store
            + Delivery City
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-[#2E6F40]" /> Live Delivery City
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rotate-45 bg-amber-500" /> Mandi
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-[#1F6F3D]" /> Farmers
          </span>
          <span>
            Visible: <strong>{features?.stateSummaries.length ?? 0}</strong> states ·{' '}
            <strong>{features?.districts.length ?? 0}</strong> districts ·{' '}
            <strong>{features?.cities.length ?? 0}</strong> cities ·{' '}
            <strong>{formatNumber(features?.farmers.length ?? 0)}</strong> farmers
          </span>
        </div>
        <span className="text-ink-400">
          {googleKey
            ? 'Google Maps Platform enabled'
            : 'Agahani Geo Engine · LGD States, Districts & Cities'}
        </span>
      </div>
    </div>
  );
}
