const EARTH_RADIUS_M = 6_378_137;
const SQ_METERS_PER_ACRE = 4_046.8564224;
const SQ_METERS_PER_HECTARE = 10_000;

export type LatLngPoint = [number, number]; // [lat, lng]

/** Cleans +91, leading 0, spaces, hyphens and parentheses from Indian mobile inputs. */
export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/[\s()-]/g, '').replace(/^(\+91|91|0)(?=[6-9]\d{9}$)/, '');
  return digits.replace(/\D/g, '').slice(-10);
}

/** Great-circle Haversine distance in kilometres. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371.0088 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Ensures polygon ring is unclosed vertex list of at least 3 distinct points. */
export function normalizeRing(vertices: readonly LatLngPoint[]): LatLngPoint[] {
  const pts = vertices.map(([lat, lng]) => [Number(lat), Number(lng)] as LatLngPoint);
  if (pts.length > 1) {
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    if (Math.abs(first[0] - last[0]) < 1e-9 && Math.abs(first[1] - last[1]) < 1e-9) {
      pts.pop();
    }
  }
  return pts;
}

/** Spherical excess shoelace formula (accurate to <0.1% for agricultural plots). */
export function computePolygonAreaSqMeters(vertices: readonly LatLngPoint[]): number {
  const pts = normalizeRing(vertices);
  if (pts.length < 3) return 0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const [lat1, lng1] = pts[i]!;
    const [lat2, lng2] = pts[(i + 1) % pts.length]!;
    total += toRad(lng2 - lng1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function polygonCentroid(vertices: readonly LatLngPoint[]): LatLngPoint {
  const pts = normalizeRing(vertices);
  if (!pts.length) return [0, 0];
  let lat = 0;
  let lng = 0;
  for (const [y, x] of pts) {
    lat += y;
    lng += x;
  }
  return [Number((lat / pts.length).toFixed(6)), Number((lng / pts.length).toFixed(6))];
}

function orient(a: LatLngPoint, b: LatLngPoint, c: LatLngPoint): number {
  return (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
}

function onSegment(p: LatLngPoint, q: LatLngPoint, r: LatLngPoint): boolean {
  return (
    Math.min(p[0], r[0]) <= q[0] + 1e-11 &&
    q[0] <= Math.max(p[0], r[0]) + 1e-11 &&
    Math.min(p[1], r[1]) <= q[1] + 1e-11 &&
    q[1] <= Math.max(p[1], r[1]) + 1e-11
  );
}

function segmentsIntersect(
  a1: LatLngPoint,
  a2: LatLngPoint,
  b1: LatLngPoint,
  b2: LatLngPoint,
): boolean {
  const o1 = orient(a1, a2, b1);
  const o2 = orient(a1, a2, b2);
  const o3 = orient(b1, b2, a1);
  const o4 = orient(b1, b2, a2);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0)))
    return true;
  if (Math.abs(o1) < 1e-12 && onSegment(a1, b1, a2)) return true;
  if (Math.abs(o2) < 1e-12 && onSegment(a1, b2, a2)) return true;
  if (Math.abs(o3) < 1e-12 && onSegment(b1, a1, b2)) return true;
  if (Math.abs(o4) < 1e-12 && onSegment(b1, a2, b2)) return true;
  return false;
}

/** Rejects self-crossing field boundaries (Section 5 automatic check). */
export function hasSelfIntersection(vertices: readonly LatLngPoint[]): boolean {
  const pts = normalizeRing(vertices);
  const n = pts.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a1 = pts[i]!;
    const a2 = pts[(i + 1) % n]!;
    for (let j = i + 1; j < n; j++) {
      // Skip adjacent edges (they share a vertex)
      if (j === i || j === (i + 1) % n || (i === 0 && j === n - 1)) continue;
      const b1 = pts[j]!;
      const b2 = pts[(j + 1) % n]!;
      if (segmentsIntersect(a1, a2, b1, b2)) return true;
    }
  }
  return false;
}

export function pointInPolygon(pt: LatLngPoint, vertices: readonly LatLngPoint[]): boolean {
  const pts = normalizeRing(vertices);
  if (pts.length < 3) return false;
  const [y, x] = pt;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [yi, xi] = pts[i]!;
    const [yj, xj] = pts[j]!;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Estimates overlap percentage (relative to ringA's area) using a 16x16 stratified grid
 * over their bounding-box intersection. Fast and pure-TS without heavy polygon clipping deps.
 */
export function estimatePolygonOverlapPct(
  ringA: readonly LatLngPoint[],
  ringB: readonly LatLngPoint[],
): number {
  const ptsA = normalizeRing(ringA);
  const ptsB = normalizeRing(ringB);
  if (ptsA.length < 3 || ptsB.length < 3) return 0;

  const box = (pts: LatLngPoint[]) => ({
    minLat: Math.min(...pts.map((p) => p[0])),
    maxLat: Math.max(...pts.map((p) => p[0])),
    minLng: Math.min(...pts.map((p) => p[1])),
    maxLng: Math.max(...pts.map((p) => p[1])),
  });
  const a = box(ptsA);
  const b = box(ptsB);

  const minLat = Math.max(a.minLat, b.minLat);
  const maxLat = Math.min(a.maxLat, b.maxLat);
  const minLng = Math.max(a.minLng, b.minLng);
  const maxLng = Math.min(a.maxLng, b.maxLng);
  if (minLat >= maxLat || minLng >= maxLng) return 0;

  const GRID = 16;
  let countA = 0;
  let countBoth = 0;
  for (let r = 0; r < GRID; r++) {
    const lat = a.minLat + ((r + 0.5) / GRID) * (a.maxLat - a.minLat);
    for (let c = 0; c < GRID; c++) {
      const lng = a.minLng + ((c + 0.5) / GRID) * (a.maxLng - a.minLng);
      const pt: LatLngPoint = [lat, lng];
      if (pointInPolygon(pt, ptsA)) {
        countA++;
        if (pointInPolygon(pt, ptsB)) countBoth++;
      }
    }
  }
  if (countA === 0) return 0;
  return Math.round((countBoth / countA) * 1000) / 10;
}

/** Smooths walked GPS polyline jitter with moving-average window (preserving vertices) and 3m spacing check. */
export function smoothWalkedTrack(
  rawPoints: readonly LatLngPoint[],
  minSpacingMeters = 3,
): LatLngPoint[] {
  if (rawPoints.length < 3) return [...rawPoints];
  const filtered: LatLngPoint[] = [rawPoints[0]!];
  for (let i = 1; i < rawPoints.length; i++) {
    const prev = filtered[filtered.length - 1]!;
    const curr = rawPoints[i]!;
    if (haversineKm(prev[0], prev[1], curr[0], curr[1]) * 1000 >= minSpacingMeters) {
      filtered.push(curr);
    }
  }
  if (filtered.length < 4) return filtered;
  return filtered.map((pt, i) => {
    if (i === 0 || i === filtered.length - 1) return pt;
    const prev = filtered[i - 1]!;
    const next = filtered[i + 1]!;
    return [
      Number(((prev[0] + pt[0] * 2 + next[0]) / 4).toFixed(6)),
      Number(((prev[1] + pt[1] * 2 + next[1]) / 4).toFixed(6)),
    ] as LatLngPoint;
  });
}

/** Parses GeoJSON (Polygon / Feature / FeatureCollection) or KML <coordinates> text into [lat, lng] ring. */
export function parseParcelGeometryText(rawText: string): LatLngPoint[] {
  const trimmed = rawText.trim();
  if (!trimmed) throw new Error('Geometry input is empty');

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const json = JSON.parse(trimmed) as {
      type?: string;
      coordinates?: unknown;
      geometry?: { coordinates?: unknown };
      features?: { geometry?: { coordinates?: unknown } }[];
    };
    const coords =
      json.type === 'FeatureCollection'
        ? json.features?.[0]?.geometry?.coordinates
        : json.type === 'Feature'
          ? json.geometry?.coordinates
          : json.coordinates;
    if (Array.isArray(coords) && Array.isArray(coords[0])) {
      const ring = Array.isArray(coords[0][0]) ? (coords[0] as number[][]) : (coords as number[][]);
      const parsed = ring
        .filter(
          (p) =>
            Array.isArray(p) &&
            p.length >= 2 &&
            Number.isFinite(Number(p[0])) &&
            Number.isFinite(Number(p[1])),
        )
        .map((p) => [Number(p[1]), Number(p[0])] as LatLngPoint);
      if (parsed.length >= 3) return normalizeRing(parsed);
    }
    throw new Error('Could not find a Polygon ring inside GeoJSON');
  }

  // KML <coordinates>lng,lat[,alt] lng,lat[,alt] ...</coordinates>
  const match = trimmed.match(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/i);
  const body = match ? match[1]! : trimmed;
  const pairs = body
    .trim()
    .split(/\s+/)
    .map((tok) => tok.split(',').map(Number))
    .filter((parts) => parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]))
    .map((parts) => [parts[1]!, parts[0]!] as LatLngPoint);

  if (pairs.length < 3) {
    throw new Error('Provide at least 3 valid coordinates (KML or GeoJSON)');
  }
  return normalizeRing(pairs);
}

export interface ParcelValidationSummary {
  valid: boolean;
  error?: string;
  areaAcres: number;
  areaHectares: number;
  localUnits: number;
  centroid: LatLngPoint;
  selfIntersects: boolean;
  maxOverlapPct: number;
  overlapFarmerId?: string;
}

export function analyzeParcelPolygon(
  vertices: readonly LatLngPoint[],
  otherFarmersParcels: { farmerId: string; vertices: readonly LatLngPoint[] }[] = [],
  acresPerLocalUnit = 0.625,
): ParcelValidationSummary {
  const ring = normalizeRing(vertices);
  if (ring.length < 3) {
    return {
      valid: false,
      error: 'A field boundary needs at least 3 corners',
      areaAcres: 0,
      areaHectares: 0,
      localUnits: 0,
      centroid: [0, 0],
      selfIntersects: false,
      maxOverlapPct: 0,
    };
  }
  const selfIntersects = hasSelfIntersection(ring);
  if (selfIntersects) {
    return {
      valid: false,
      error: 'Boundary crosses itself — adjust corners so edges do not intersect',
      areaAcres: 0,
      areaHectares: 0,
      localUnits: 0,
      centroid: polygonCentroid(ring),
      selfIntersects: true,
      maxOverlapPct: 0,
    };
  }
  const sqM = computePolygonAreaSqMeters(ring);
  const areaAcres = Math.round((sqM / SQ_METERS_PER_ACRE) * 100) / 100;
  const areaHectares = Math.round((sqM / SQ_METERS_PER_HECTARE) * 100) / 100;
  const localUnits = Math.round((areaAcres / (acresPerLocalUnit || 0.625)) * 100) / 100;
  const centroid = polygonCentroid(ring);

  if (areaAcres < 0.01) {
    return {
      valid: false,
      error: `Parcel area (${areaAcres} ac) is below minimum 0.01 acre`,
      areaAcres,
      areaHectares,
      localUnits,
      centroid,
      selfIntersects: false,
      maxOverlapPct: 0,
    };
  }

  let maxOverlapPct = 0;
  let overlapFarmerId: string | undefined;
  for (const other of otherFarmersParcels) {
    const pct = estimatePolygonOverlapPct(ring, other.vertices);
    if (pct > maxOverlapPct) {
      maxOverlapPct = pct;
      overlapFarmerId = other.farmerId;
    }
  }

  return {
    valid: true,
    areaAcres,
    areaHectares,
    localUnits,
    centroid,
    selfIntersects: false,
    maxOverlapPct,
    ...(overlapFarmerId && { overlapFarmerId }),
  };
}

function clipHalfPlane(
  poly: [number, number][],
  sx: number,
  sy: number,
  ox: number,
  oy: number,
): [number, number][] {
  if (poly.length === 0) return [];
  const mx = (sx + ox) / 2;
  const my = (sy + oy) / 2;
  const nx = ox - sx;
  const ny = oy - sy;
  const inside = (px: number, py: number) => (px - mx) * nx + (py - my) * ny <= 0;

  const out: [number, number][] = [];
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]!;
    const [bx, by] = poly[(i + 1) % poly.length]!;
    const aIn = inside(ax, ay);
    const bIn = inside(bx, by);
    const denom = (bx - ax) * nx + (by - ay) * ny;
    const intersect = (): [number, number] => {
      if (Math.abs(denom) < 1e-9) return [ax, ay];
      const t = ((mx - ax) * nx + (my - ay) * ny) / denom;
      return [ax + t * (bx - ax), ay + t * (by - ay)];
    };

    if (aIn && bIn) {
      out.push([bx, by]);
    } else if (aIn && !bIn) {
      out.push(intersect());
    } else if (!aIn && bIn) {
      out.push(intersect(), [bx, by]);
    }
  }
  return out;
}

/** Computes Sutherland-Hodgman Voronoi SVG path cells bounded to [width, height]. */
export function buildVoronoiCells(
  sites: { name: string; x: number; y: number }[],
  width: number,
  height: number,
): { name: string; path: string }[] {
  const box: [number, number][] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];

  return sites.map((site, idx) => {
    let poly = box;
    for (let j = 0; j < sites.length; j++) {
      if (j === idx || poly.length === 0) continue;
      const other = sites[j]!;
      poly = clipHalfPlane(poly, site.x, site.y, other.x, other.y);
    }
    const path =
      poly.length >= 3
        ? poly
            .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
            .join(' ') + ' Z'
        : '';
    return { name: site.name, path };
  });
}
