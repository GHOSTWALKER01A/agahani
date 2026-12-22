'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { LoaderCircle, Maximize2, Minus, Plus, Sprout } from 'lucide-react';
import { SOURCING_BELT, humanize, type StateCode } from '@agahani/shared';
import { cn } from '@/core/utils/cn';
import { clampZoom, computeStateBoundsTransform, useIndiaStatesGeo } from './geo-states';

export interface MapPoint {
  id: string;
  kind: 'store' | 'fpo';
  name: string;
  sub: string;
  status: string;
  /** Filled marker = live (operational store / partner FPO); hollow = upcoming or in the pipeline. */
  live: boolean;
  latitude: number;
  longitude: number;
}

interface IndiaMapProps {
  values: Partial<Record<StateCode, number>>;
  metricLabel: string;
  formatValue: (n: number) => string;
  points: MapPoint[];
  selected: StateCode | null;
  onSelect: (code: StateCode | null) => void;
}

const W = 600;
const H = 680;
const MAX_ZOOM = 14;
const EMPTY = '#F2F1EE';
const LOW = [0xe6, 0xe9, 0xf2];
const HIGH = [0x2a, 0x3b, 0x6b];

const shade = (t: number) =>
  `rgb(${LOW.map((l, i) => Math.round(l + (HIGH[i]! - l) * t)).join(',')})`;

export function IndiaMap({
  values,
  metricLabel,
  formatValue,
  points,
  selected,
  onSelect,
}: IndiaMapProps) {
  const { fc, error } = useIndiaStatesGeo();
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [t, setT] = useState({ k: 1, x: 0, y: 0 });
  const [layers, setLayers] = useState({ stores: true, fpos: true });
  const [tip, setTip] = useState<{ x: number; y: number; title: string; body: string } | null>(
    null,
  );
  const drag = useRef<{ px: number; py: number; moved: number } | null>(null);
  // Mirrors "a drag is in progress" for the cursor: refs must not be read during render.
  const [dragging, setDragging] = useState(false);

  const projection = useMemo(
    () =>
      fc
        ? geoMercator().fitExtent(
            [
              [16, 16],
              [W - 16, H - 16],
            ],
            fc,
          )
        : null,
    [fc],
  );
  const path = useMemo(() => (projection ? geoPath(projection) : null), [projection]);
  const max = Math.max(1, ...Object.values(values).map((v) => v ?? 0));

  /** Converts a client point to SVG viewBox units. */
  const toSvg = useCallback((clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  }, []);

  const zoomAt = useCallback((factor: number, cx = W / 2, cy = H / 2) => {
    setT((p) => {
      const k = clampZoom(p.k * factor, 1, MAX_ZOOM);
      return { k, x: cx - (cx - p.x) * (k / p.k), y: cy - (cy - p.y) * (k / p.k) };
    });
  }, []);

  const fitTo = useCallback(
    (codes: readonly StateCode[]) => {
      if (!fc || !path) return;
      const next = computeStateBoundsTransform(fc, path, codes, W, H, MAX_ZOOM);
      if (next) setT(next);
    },
    [fc, path],
  );

  // Wheel zoom needs a non-passive listener to stop the page from scrolling.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = toSvg(e.clientX, e.clientY);
      zoomAt(e.deltaY < 0 ? 1.25 : 0.8, p.x, p.y);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [toSvg, zoomAt, fc]);

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    drag.current = { px: e.clientX, py: e.clientY, moved: 0 };
    setDragging(true);
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!drag.current || e.buttons !== 1) return;
    const r = svgRef.current!.getBoundingClientRect();
    const dx = ((e.clientX - drag.current.px) / r.width) * W;
    const dy = ((e.clientY - drag.current.py) / r.height) * H;
    drag.current = {
      px: e.clientX,
      py: e.clientY,
      moved: drag.current.moved + Math.abs(dx) + Math.abs(dy),
    };
    if (drag.current.moved > 4) {
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      setTip(null);
      setT((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
    }
  };
  const wasDrag = () => (drag.current?.moved ?? 0) > 4;

  const showTip = (e: ReactPointerEvent | React.MouseEvent, title: string, body: string) => {
    const r = wrapRef.current!.getBoundingClientRect();
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, title, body });
  };

  const visiblePoints = points.filter((p) => (p.kind === 'store' ? layers.stores : layers.fpos));

  return (
    <div
      ref={wrapRef}
      className="relative overflow-hidden rounded-lg border border-ink-200 bg-[#FAFAF7]"
    >
      {!fc && (
        <div className="grid aspect-[600/680] place-items-center text-ink-500">
          {error ? (
            <p className="text-sm">
              The map outline could not be loaded. Check that /geo/india-states.json is deployed.
            </p>
          ) : (
            <LoaderCircle className="size-6 animate-spin" aria-label="Loading map" />
          )}
        </div>
      )}
      {fc && path && projection && (
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full touch-none select-none"
          role="group"
          aria-label={`Map of India by state, shaded by ${metricLabel.toLowerCase()}, with Agahani stores and FPOs`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => {
            setDragging(false);
            // Cleared after the click handlers have read wasDrag().
            setTimeout(() => (drag.current = null), 0);
          }}
          onPointerLeave={() => {
            setTip(null);
            setDragging(false);
          }}
          style={{ cursor: dragging ? 'grabbing' : 'grab' }}
        >
          <g transform={`translate(${t.x} ${t.y}) scale(${t.k})`}>
            {fc.features.map((f) => {
              const code = f.properties.code;
              const v = values[code] ?? 0;
              const isSel = selected === code;
              return (
                <path
                  key={code}
                  d={path(f) ?? undefined}
                  fill={v > 0 ? shade(Math.sqrt(v / max)) : EMPTY}
                  stroke={isSel ? '#E0A21B' : '#FFFFFF'}
                  strokeWidth={(isSel ? 2.2 : 0.7) / t.k}
                  className="cursor-pointer outline-none transition-[fill] hover:brightness-95 focus-visible:brightness-90"
                  tabIndex={0}
                  role="button"
                  aria-pressed={isSel}
                  aria-label={`${f.properties.name}: ${formatValue(v)} ${metricLabel.toLowerCase()}`}
                  onClick={() => !wasDrag() && onSelect(isSel ? null : code)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(isSel ? null : code);
                    }
                  }}
                  onMouseMove={(e) =>
                    showTip(e, f.properties.name, `${formatValue(v)} ${metricLabel.toLowerCase()}`)
                  }
                  onMouseLeave={() => setTip(null)}
                />
              );
            })}
            {/* Re-draw the selected outline on top so neighbours don't cover it */}
            {selected &&
              (() => {
                const f = fc.features.find((x) => x.properties.code === selected);
                return f ? (
                  <path
                    d={path(f) ?? undefined}
                    fill="none"
                    stroke="#E0A21B"
                    strokeWidth={2.4 / t.k}
                    pointerEvents="none"
                  />
                ) : null;
              })()}
            {fc.features.map((f) => {
              const code = f.properties.code;
              const [cx, cy] = path.centroid(f);
              if (!Number.isFinite(cx)) return null;
              const v = values[code] ?? 0;
              const majorState = [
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
                'JK',
                'LA',
              ].includes(code);
              if (t.k < 2.1 && !majorState && v === 0) return null;
              return (
                <text
                  key={`l-${code}`}
                  x={cx}
                  y={cy}
                  textAnchor="middle"
                  fontSize={(t.k >= 2.2 ? 11 : 8.5) / t.k}
                  fontWeight={v > 0 ? 700 : 500}
                  fill="#3A342E"
                  pointerEvents="none"
                  style={{ paintOrder: 'stroke' }}
                  stroke="#FAFAF7"
                  strokeWidth={2.4 / t.k}
                >
                  {t.k >= 2.2 ? `${f.properties.name}${v > 0 ? ` (${formatValue(v)})` : ''}` : code}
                </text>
              );
            })}
            {t.k >= 2.2 &&
              visiblePoints.map((p) => {
                const xy = projection([p.longitude, p.latitude]);
                if (!xy) return null;
                return (
                  <text
                    key={`pl-${p.id}`}
                    x={xy[0] + 7 / t.k}
                    y={xy[1] + 3 / t.k}
                    fontSize={9 / t.k}
                    fontWeight={600}
                    fill="#1F2E5A"
                    stroke="#FAFAF7"
                    strokeWidth={2 / t.k}
                    style={{ paintOrder: 'stroke' }}
                    pointerEvents="none"
                  >
                    {p.sub}
                  </text>
                );
              })}
            {visiblePoints.map((p) => {
              const xy = projection([p.longitude, p.latitude]);
              if (!xy) return null;
              const [x, y] = xy;
              const label = `${p.name}, ${p.sub}, ${humanize(p.status).toLowerCase()}`;
              const common = {
                onMouseMove: (e: React.MouseEvent) =>
                  showTip(e, p.name, `${p.sub}, ${humanize(p.status).toLowerCase()}`),
                onMouseLeave: () => setTip(null),
                className: 'cursor-default',
              };
              if (p.kind === 'store') {
                const s = 10 / t.k;
                return (
                  <rect
                    key={p.id}
                    x={x - s / 2}
                    y={y - s / 2}
                    width={s}
                    height={s}
                    rx={1.5 / t.k}
                    fill={p.live ? '#E0A21B' : '#FFFFFF'}
                    stroke="#1F2E5A"
                    strokeWidth={1.6 / t.k}
                    {...common}
                  >
                    <title>{label}</title>
                  </rect>
                );
              }
              return (
                <circle
                  key={p.id}
                  cx={x}
                  cy={y}
                  r={5 / t.k}
                  fill={p.live ? '#2F6B3A' : '#FFFFFF'}
                  stroke={p.live ? '#FFFFFF' : '#2F6B3A'}
                  strokeWidth={1.6 / t.k}
                  {...common}
                >
                  <title>{label}</title>
                </circle>
              );
            })}
          </g>
        </svg>
      )}

      {tip && (
        <div
          className="pointer-events-none absolute z-10 max-w-60 -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-md bg-neel-950 px-3 py-2 text-sm text-white shadow-lg"
          style={{ left: tip.x, top: tip.y }}
        >
          <p className="font-medium">{tip.title}</p>
          <p className="text-neel-200">{tip.body}</p>
        </div>
      )}

      {fc && (
        <>
          <div className="absolute top-3 right-3 flex flex-col overflow-hidden rounded-md border border-ink-200 bg-white shadow-sm">
            <button
              type="button"
              onClick={() => zoomAt(1.4)}
              className="p-2 text-ink-700 hover:bg-ink-50"
              aria-label="Zoom in"
            >
              <Plus className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => zoomAt(1 / 1.4)}
              className="border-t border-ink-200 p-2 text-ink-700 hover:bg-ink-50"
              aria-label="Zoom out"
            >
              <Minus className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setT({ k: 1, x: 0, y: 0 })}
              className="border-t border-ink-200 p-2 text-ink-700 hover:bg-ink-50"
              aria-label="Show all of India"
            >
              <Maximize2 className="size-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => fitTo(SOURCING_BELT)}
            className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-md border border-ink-200 bg-white px-2.5 py-1.5 text-sm font-medium text-neel-900 shadow-sm hover:bg-haldi-50"
          >
            <Sprout className="size-4 text-dhaan-600" aria-hidden />
            Sourcing belt
          </button>

          <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-2 rounded-md border border-ink-200 bg-white/95 px-3 py-2 text-[13px] text-ink-700 shadow-sm">
              <LayerToggle
                on={layers.stores}
                onChange={(v) => setLayers((l) => ({ ...l, stores: v }))}
                label="Agahani stores"
              >
                <svg width="12" height="12" aria-hidden>
                  <rect
                    x="1"
                    y="1"
                    width="10"
                    height="10"
                    rx="1.5"
                    fill="#E0A21B"
                    stroke="#1F2E5A"
                    strokeWidth="1.5"
                  />
                </svg>
              </LayerToggle>
              <LayerToggle
                on={layers.fpos}
                onChange={(v) => setLayers((l) => ({ ...l, fpos: v }))}
                label="FPOs"
              >
                <svg width="12" height="12" aria-hidden>
                  <circle cx="6" cy="6" r="5" fill="#2F6B3A" />
                </svg>
              </LayerToggle>
              <span className="text-ink-500">
                Hollow marker: upcoming store or FPO in the pipeline
              </span>
            </div>
            <div className="rounded-md border border-ink-200 bg-white/95 px-3 py-2 text-[13px] text-ink-700 shadow-sm">
              <p className="mb-1">{metricLabel} by state</p>
              <div
                className="h-2 w-40 rounded-full"
                style={{ background: `linear-gradient(to right, ${shade(0.05)}, ${shade(1)})` }}
                aria-hidden
              />
              <div className="mt-0.5 flex justify-between tabular-nums text-ink-500">
                <span>0</span>
                <span>{formatValue(max)}</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function LayerToggle({
  on,
  onChange,
  label,
  children,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded px-1 transition-opacity',
        !on && 'opacity-40',
      )}
    >
      {children}
      {label}
    </button>
  );
}
