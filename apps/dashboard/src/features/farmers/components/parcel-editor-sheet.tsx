'use client';

import { useMemo, useState, type ChangeEvent } from 'react';
import { Footprints, PenTool, RotateCcw, Upload } from 'lucide-react';
import {
  PARCEL_TENURES,
  analyzeParcelPolygon,
  formatNumber,
  humanize,
  parseParcelGeometryText,
  type LatLngPoint,
  type ParcelTenure,
} from '@agahani/shared';
import { Sheet } from '@/shared/components/ui/sheet';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input, Select, Textarea } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Segmented } from '@/shared/components/ui/segmented';
import { api } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';

interface ParcelEditorSheetProps {
  open: boolean;
  onClose: () => void;
  farmerId: string;
  farmerName: string;
  district: string;
  baseLat?: number | null;
  baseLng?: number | null;
  cropNames: string[];
}

export function ParcelEditorSheet({
  open,
  onClose,
  farmerId,
  farmerName,
  district,
  baseLat,
  baseLng,
  cropNames,
}: ParcelEditorSheetProps) {
  const anchorLat = baseLat ?? 24.16;
  const anchorLng = baseLng ?? 83.81;

  const [mode, setMode] = useState<'WALKED' | 'DRAWN' | 'IMPORT'>('WALKED');
  const [name, setName] = useState('Main paddy plot');
  const [khasraNo, setKhasraNo] = useState('');
  const [tenure, setTenure] = useState<ParcelTenure>('OWNED');
  const [vertices, setVertices] = useState<LatLngPoint[]>([]);
  const [walking, setWalking] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsErr, setGpsErr] = useState<string | null>(null);
  const [rawImport, setRawImport] = useState('');
  // Keyboard / screen-reader path for "Draw boundary": type a corner instead of clicking the grid.
  const [cornerLat, setCornerLat] = useState('');
  const [cornerLng, setCornerLng] = useState('');
  const [cornerErr, setCornerErr] = useState<string | null>(null);
  const [importErr, setImportErr] = useState<string | null>(null);

  const analysis = useMemo(() => analyzeParcelPolygon(vertices), [vertices]);

  const saveParcel = useApiMutation(
    () =>
      mode === 'IMPORT' && rawImport.trim()
        ? api.post(`/farmers/${farmerId}/parcels/import`, {
            name: name.trim(),
            ...(khasraNo.trim() && { khasraNo: khasraNo.trim() }),
            tenure,
            rawGeometry: rawImport.trim(),
          })
        : api.post(`/farmers/${farmerId}/parcels`, {
            name: name.trim(),
            ...(khasraNo.trim() && { khasraNo: khasraNo.trim() }),
            tenure,
            cropNames,
            method: mode === 'WALKED' ? 'WALKED' : 'DRAWN',
            ...(gpsAccuracy !== null && { accuracyMeters: gpsAccuracy }),
            vertices,
          }),
    {
      invalidate: [['farmer-parcels', farmerId], ['farmer-insights', farmerId], ['map-features']],
      success: 'Land boundary saved',
      onSuccess: () => {
        setVertices([]);
        setRawImport('');
        onClose();
      },
    },
  );

  function addCanvasCorner(e: React.MouseEvent<SVGSVGElement>) {
    if (mode !== 'DRAWN') return;
    const r = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width;
    const ny = (e.clientY - r.top) / r.height;
    // Maps 360x220 canvas to a ~450m x 280m plot grid centered on the farmer anchor
    const lat = Number((anchorLat + (0.5 - ny) * 0.0028).toFixed(6));
    const lng = Number((anchorLng + (nx - 0.5) * 0.0042).toFixed(6));
    setVertices((prev) => [...prev, [lat, lng]]);
  }

  function addTypedCorner() {
    const lat = Number(cornerLat.trim());
    const lng = Number(cornerLng.trim());
    if (
      !cornerLat.trim() ||
      !cornerLng.trim() ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      setCornerErr('Enter a latitude (−90 to 90) and longitude (−180 to 180) in decimal degrees.');
      return;
    }
    setCornerErr(null);
    setVertices((prev) => [...prev, [Number(lat.toFixed(6)), Number(lng.toFixed(6))]]);
    setCornerLat('');
    setCornerLng('');
  }

  function recordWalkVertex() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsErr(
        'Device GPS is unavailable in this browser. Use "Draw boundary" or "Import KML / GeoJSON" instead.',
      );
      return;
    }
    setGpsErr(null);
    setWalking(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setWalking(false);
        setGpsAccuracy(Math.round(pos.coords.accuracy));
        setVertices((prev) => [
          ...prev,
          [Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6))],
        ]);
      },
      (err) => {
        setWalking(false);
        setGpsErr(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Enable GPS access or switch to "Draw boundary".'
            : 'Could not obtain a GPS fix (timeout/weak signal). Step into an open area or use "Draw boundary".',
        );
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  }

  function handleParseImport(text: string) {
    setRawImport(text);
    setImportErr(null);
    if (!text.trim()) {
      setVertices([]);
      return;
    }
    try {
      const ring = parseParcelGeometryText(text);
      setVertices(ring);
    } catch (err) {
      // Never keep the previous file's polygon on screen (or saveable) after a failed parse.
      setVertices([]);
      setImportErr(err instanceof Error ? err.message : 'Invalid geometry');
    }
  }

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => handleParseImport(String(reader.result ?? ''));
    reader.onerror = () => {
      setVertices([]);
      setImportErr('Could not read that file. Try again or paste its contents.');
    };
    reader.readAsText(file, 'utf-8');
    // Allow re-selecting the same file after editing it on disk.
    input.value = '';
  }

  // Convert current polygon vertices to SVG preview points
  const previewSvgPoints = useMemo(() => {
    if (!vertices.length) return '';
    const lats = vertices.map((v) => v[0]);
    const lngs = vertices.map((v) => v[1]);
    const minLat = Math.min(...lats, anchorLat - 0.0014);
    const maxLat = Math.max(...lats, anchorLat + 0.0014);
    const minLng = Math.min(...lngs, anchorLng - 0.0021);
    const maxLng = Math.max(...lngs, anchorLng + 0.0021);
    const latSpan = Math.max(0.001, maxLat - minLat);
    const lngSpan = Math.max(0.001, maxLng - minLng);
    return vertices
      .map(([lat, lng]) => {
        const x = 20 + ((lng - minLng) / lngSpan) * 320;
        const y = 200 - ((lat - minLat) / latSpan) * 180;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [vertices, anchorLat, anchorLng]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title={`Map land for ${farmerName}`}
      description="Agahani working map, not a legal land record. Self-crossing shapes and parcels under 0.01 acre are blocked automatically."
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              setVertices([]);
              setGpsAccuracy(null);
            }}
            disabled={!vertices.length}
          >
            <RotateCcw className="size-4" aria-hidden /> Reset points
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={saveParcel.isPending}
            disabled={!name.trim() || !analysis.valid}
            onClick={() => saveParcel.mutate(undefined)}
          >
            Save parcel ({analysis.valid ? `${analysis.areaAcres} ac` : 'incomplete'})
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-md border border-haldi-300 bg-haldi-50 px-3 py-2 text-xs text-neel-900">
          <strong>Working Map Notice:</strong> Boundaries help estimate crop yield and overlap in{' '}
          {district}; they do not replace revenue/Khatiyan records. Drawn corners use open base
          grids (never traced from Google imagery).
        </div>

        <Segmented
          label="Capture method"
          value={mode}
          onChange={(v) => {
            if (v === mode) return;
            // Points from one capture method must not leak into another (e.g. GPS accuracy on a
            // drawn boundary, or drawn corners appended to an imported ring).
            setMode(v);
            setVertices([]);
            setGpsAccuracy(null);
            setGpsErr(null);
            setRawImport('');
            setImportErr(null);
            setCornerErr(null);
          }}
          options={[
            { value: 'WALKED', label: 'Walk boundary (GPS default)' },
            { value: 'DRAWN', label: 'Draw boundary' },
            { value: 'IMPORT', label: 'Import KML / GeoJSON' },
          ]}
        />

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Plot / parcel name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Field near pond"
            />
          </Field>
          <Field label="Khasra / plot no.">
            <Input
              value={khasraNo}
              onChange={(e) => setKhasraNo(e.target.value)}
              placeholder="Optional"
            />
          </Field>
          <Field label="Tenure">
            <Select
              value={tenure}
              onChange={(e) => setTenure(e.target.value as ParcelTenure)}
              options={PARCEL_TENURES.map((t) => ({ value: t, label: humanize(t) }))}
            />
          </Field>
        </div>

        {mode === 'WALKED' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-200 bg-ink-50 p-3 text-sm">
              <div>
                <p className="font-medium text-ink-900">Walk the field edge & capture corners</p>
                <p className="text-xs text-ink-500">
                  Points every ~3m are smoothed for GPS jitter. Captured {vertices.length} point(s)
                  {gpsAccuracy !== null ? ` · last ±${gpsAccuracy}m` : ''}.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                loading={walking}
                onClick={recordWalkVertex}
              >
                <Footprints className="size-4" aria-hidden /> Record GPS corner
              </Button>
            </div>
            {gpsErr && (
              <p
                role="alert"
                className="rounded-md border border-sindoor-300 bg-sindoor-50 px-3 py-2 text-xs text-sindoor-800"
              >
                {gpsErr}
              </p>
            )}
          </div>
        )}

        {mode === 'DRAWN' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-ink-600">
              <span className="inline-flex items-center gap-1">
                <PenTool className="size-3.5" aria-hidden /> Click on the grid below to place field
                corners ({vertices.length} placed)
              </span>
              {vertices.length > 0 && (
                <button
                  type="button"
                  onClick={() => setVertices((p) => p.slice(0, -1))}
                  className="text-neel-700 hover:underline"
                >
                  Undo last point
                </button>
              )}
            </div>
            <div
              role="group"
              aria-label="Add a corner by coordinates"
              className="flex flex-wrap items-end gap-2"
            >
              <label className="flex flex-col gap-1 text-xs text-ink-700">
                Latitude
                <Input
                  inputMode="decimal"
                  value={cornerLat}
                  onChange={(e) => setCornerLat(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTypedCorner();
                    }
                  }}
                  placeholder={anchorLat.toFixed(5)}
                  className="h-8 w-32 text-sm"
                  aria-invalid={cornerErr ? true : undefined}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-ink-700">
                Longitude
                <Input
                  inputMode="decimal"
                  value={cornerLng}
                  onChange={(e) => setCornerLng(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTypedCorner();
                    }
                  }}
                  placeholder={anchorLng.toFixed(5)}
                  className="h-8 w-32 text-sm"
                  aria-invalid={cornerErr ? true : undefined}
                />
              </label>
              <Button size="sm" variant="secondary" onClick={addTypedCorner}>
                Add corner
              </Button>
            </div>
            {cornerErr && (
              <p role="alert" className="text-xs text-sindoor-700">
                {cornerErr}
              </p>
            )}
          </div>
        )}

        {mode === 'IMPORT' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-700">
                Paste GeoJSON / KML or upload file
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-ink-300 bg-white px-2.5 py-1 text-xs hover:bg-ink-50">
                <Upload className="size-3.5" aria-hidden /> Upload file
                <input
                  type="file"
                  accept=".kml,.geojson,.json"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
            <Textarea
              rows={4}
              value={rawImport}
              onChange={(e) => handleParseImport(e.target.value)}
              placeholder='{"type":"Polygon","coordinates":[[[83.809,24.161],[83.810,24.161],[83.810,24.162],[83.809,24.162]]]}'
              className="font-mono text-xs"
            />
            {importErr && <p className="text-xs text-sindoor-700">{importErr}</p>}
          </div>
        )}

        {/* Interactive Polygon Preview SVG */}
        <div className="overflow-hidden rounded-lg border border-ink-200 bg-[#F4F1EA]">
          <svg
            viewBox="0 0 360 220"
            role="img"
            aria-label={`Boundary preview: ${vertices.length} corner${vertices.length === 1 ? '' : 's'} placed`}
            onClick={addCanvasCorner}
            className={mode === 'DRAWN' ? 'h-52 w-full cursor-crosshair' : 'h-52 w-full'}
          >
            <defs>
              <pattern id="parcelGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#DFDBD1" strokeWidth="0.8" />
              </pattern>
            </defs>
            <rect width="360" height="220" fill="url(#parcelGrid)" />
            {vertices.length >= 3 && (
              <polygon
                points={previewSvgPoints}
                fill={analysis.valid ? 'rgba(47, 107, 58, 0.25)' : 'rgba(194, 50, 30, 0.25)'}
                stroke={analysis.valid ? '#2F6B3A' : '#C2321E'}
                strokeWidth="2"
              />
            )}
            {vertices.length >= 2 && (
              <polyline
                points={previewSvgPoints}
                fill="none"
                stroke="#1F2E5A"
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
            )}
            {previewSvgPoints
              .split(' ')
              .filter(Boolean)
              .map((pt, idx) => {
                const [cx, cy] = pt.split(',').map(Number);
                return (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r="4"
                    fill="#1F2E5A"
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                  />
                );
              })}
          </svg>
        </div>

        {/* Geodesic Calculation & Automatic Sanity Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 bg-white px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>
              <strong>{formatNumber(analysis.areaAcres)}</strong> acres
            </span>
            <span>
              <strong>{formatNumber(analysis.areaHectares)}</strong> ha
            </span>
            <span>
              <strong>{formatNumber(analysis.localUnits)}</strong> Bigha ({district})
            </span>
          </div>
          {!analysis.valid && vertices.length >= 3 ? (
            <Badge tone="danger">{analysis.error}</Badge>
          ) : analysis.valid ? (
            <Badge tone="success">Shape valid</Badge>
          ) : (
            <Badge tone="neutral">Need ≥ 3 points</Badge>
          )}
        </div>
      </div>
    </Sheet>
  );
}
