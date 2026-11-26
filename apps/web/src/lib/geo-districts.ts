import type { StateCode } from '@agahani/shared';

export interface DistrictGeoPoint {
  name: string;
  nameHi: string;
  stateCode: 'BR' | 'JH';
  lat: number;
  lng: number;
  labelAlign?: 'left' | 'right' | 'top' | 'bottom';
}

export const JAMSHEDPUR_HUB = {
  name: 'Jamshedpur',
  nameHi: 'जमशेदपुर',
  lat: 22.8046,
  lng: 86.2029,
};

/**
 * Geographic centroids for all 38 Bihar and 24 Jharkhand districts
 * (names aligned with `DISTRICTS_BY_STATE` in `@agahani/shared`).
 */
export const BIHAR_JHARKHAND_DISTRICTS: DistrictGeoPoint[] = [
  // ---- Bihar (38 districts) ----
  { name: 'West Champaran', nameHi: 'पश्चिम चंपारण', stateCode: 'BR', lat: 27.15, lng: 84.38 },
  { name: 'East Champaran', nameHi: 'पूर्वी चंपारण', stateCode: 'BR', lat: 26.65, lng: 84.91 },
  { name: 'Sheohar', nameHi: 'शिवहर', stateCode: 'BR', lat: 26.52, lng: 85.29 },
  { name: 'Sitamarhi', nameHi: 'सीतामढ़ी', stateCode: 'BR', lat: 26.6, lng: 85.49 },
  { name: 'Madhubani', nameHi: 'मधुबनी', stateCode: 'BR', lat: 26.35, lng: 86.07, labelAlign: 'top' },
  { name: 'Supaul', nameHi: 'सुपौल', stateCode: 'BR', lat: 26.12, lng: 86.6 },
  { name: 'Araria', nameHi: 'अररिया', stateCode: 'BR', lat: 26.15, lng: 87.46 },
  { name: 'Kishanganj', nameHi: 'किशनगंज', stateCode: 'BR', lat: 26.1, lng: 87.94 },
  { name: 'Gopalganj', nameHi: 'गोपालगंज', stateCode: 'BR', lat: 26.47, lng: 84.44 },
  { name: 'Siwan', nameHi: 'सीवान', stateCode: 'BR', lat: 26.22, lng: 84.36 },
  { name: 'Saran', nameHi: 'सारण', stateCode: 'BR', lat: 25.91, lng: 84.74 },
  { name: 'Muzaffarpur', nameHi: 'मुजफ्फरपुर', stateCode: 'BR', lat: 26.12, lng: 85.36 },
  { name: 'Vaishali', nameHi: 'वैशाली', stateCode: 'BR', lat: 25.75, lng: 85.35 },
  { name: 'Darbhanga', nameHi: 'दरभंगा', stateCode: 'BR', lat: 26.15, lng: 85.89, labelAlign: 'left' },
  { name: 'Samastipur', nameHi: 'समस्तीपुर', stateCode: 'BR', lat: 25.86, lng: 85.78 },
  { name: 'Begusarai', nameHi: 'बेगूसराय', stateCode: 'BR', lat: 25.42, lng: 86.13 },
  { name: 'Khagaria', nameHi: 'खगड़िया', stateCode: 'BR', lat: 25.5, lng: 86.47 },
  { name: 'Saharsa', nameHi: 'सहरसा', stateCode: 'BR', lat: 25.88, lng: 86.6 },
  { name: 'Madhepura', nameHi: 'मधेपुरा', stateCode: 'BR', lat: 25.92, lng: 86.79 },
  { name: 'Purnia', nameHi: 'पूर्णिया', stateCode: 'BR', lat: 25.78, lng: 87.48, labelAlign: 'right' },
  { name: 'Katihar', nameHi: 'कटिहार', stateCode: 'BR', lat: 25.54, lng: 87.57 },
  { name: 'Buxar', nameHi: 'बक्सर', stateCode: 'BR', lat: 25.56, lng: 83.98 },
  { name: 'Bhojpur', nameHi: 'भोजपुर', stateCode: 'BR', lat: 25.55, lng: 84.56 },
  { name: 'Patna', nameHi: 'पटना', stateCode: 'BR', lat: 25.59, lng: 85.14, labelAlign: 'left' },
  { name: 'Nalanda', nameHi: 'नालंदा', stateCode: 'BR', lat: 25.2, lng: 85.52 },
  { name: 'Sheikhpura', nameHi: 'शेखपुरा', stateCode: 'BR', lat: 25.14, lng: 85.84 },
  { name: 'Lakhisarai', nameHi: 'लखीसराय', stateCode: 'BR', lat: 25.16, lng: 86.09 },
  { name: 'Munger', nameHi: 'मुंगेर', stateCode: 'BR', lat: 25.37, lng: 86.47 },
  { name: 'Bhagalpur', nameHi: 'भागलपुर', stateCode: 'BR', lat: 25.24, lng: 86.98, labelAlign: 'right' },
  { name: 'Kaimur', nameHi: 'कैमूर', stateCode: 'BR', lat: 25.04, lng: 83.61 },
  { name: 'Rohtas', nameHi: 'रोहतास', stateCode: 'BR', lat: 24.95, lng: 84.02 },
  { name: 'Arwal', nameHi: 'अरवल', stateCode: 'BR', lat: 25.25, lng: 84.68 },
  { name: 'Jehanabad', nameHi: 'जहानाबाद', stateCode: 'BR', lat: 25.21, lng: 84.99 },
  { name: 'Aurangabad', nameHi: 'औरंगाबाद', stateCode: 'BR', lat: 24.75, lng: 84.37 },
  { name: 'Gaya', nameHi: 'गया', stateCode: 'BR', lat: 24.79, lng: 85.0 },
  { name: 'Nawada', nameHi: 'नवादा', stateCode: 'BR', lat: 24.88, lng: 85.54 },
  { name: 'Jamui', nameHi: 'जमुई', stateCode: 'BR', lat: 24.92, lng: 86.22 },
  { name: 'Banka', nameHi: 'बांका', stateCode: 'BR', lat: 24.88, lng: 86.92, labelAlign: 'bottom' },

  // ---- Jharkhand (24 districts) ----
  { name: 'Garhwa', nameHi: 'गढ़वा', stateCode: 'JH', lat: 24.16, lng: 83.81, labelAlign: 'left' },
  { name: 'Palamu', nameHi: 'पलामू', stateCode: 'JH', lat: 24.04, lng: 84.07, labelAlign: 'right' },
  { name: 'Latehar', nameHi: 'लातेहार', stateCode: 'JH', lat: 23.74, lng: 84.5 },
  { name: 'Chatra', nameHi: 'चतरा', stateCode: 'JH', lat: 24.21, lng: 84.87 },
  { name: 'Hazaribagh', nameHi: 'हजारीबाग', stateCode: 'JH', lat: 23.99, lng: 85.36 },
  { name: 'Koderma', nameHi: 'कोडरमा', stateCode: 'JH', lat: 24.47, lng: 85.59 },
  { name: 'Giridih', nameHi: 'गिरिडीह', stateCode: 'JH', lat: 24.19, lng: 86.3 },
  { name: 'Deoghar', nameHi: 'देवघर', stateCode: 'JH', lat: 24.48, lng: 86.7 },
  { name: 'Jamtara', nameHi: 'जामताड़ा', stateCode: 'JH', lat: 23.96, lng: 86.8 },
  { name: 'Dumka', nameHi: 'दुमका', stateCode: 'JH', lat: 24.27, lng: 87.25 },
  { name: 'Godda', nameHi: 'गोड्डा', stateCode: 'JH', lat: 24.83, lng: 87.21 },
  { name: 'Sahibganj', nameHi: 'साहिबगंज', stateCode: 'JH', lat: 25.24, lng: 87.64 },
  { name: 'Pakur', nameHi: 'पाकुड़', stateCode: 'JH', lat: 24.63, lng: 87.85 },
  { name: 'Dhanbad', nameHi: 'धनबाद', stateCode: 'JH', lat: 23.8, lng: 86.43 },
  { name: 'Bokaro', nameHi: 'बोकारो', stateCode: 'JH', lat: 23.67, lng: 86.15 },
  { name: 'Ramgarh', nameHi: 'रामगढ़', stateCode: 'JH', lat: 23.63, lng: 85.52 },
  { name: 'Ranchi', nameHi: 'रांची', stateCode: 'JH', lat: 23.34, lng: 85.31 },
  { name: 'Lohardaga', nameHi: 'लोहरदगा', stateCode: 'JH', lat: 23.43, lng: 84.68 },
  { name: 'Gumla', nameHi: 'गुमला', stateCode: 'JH', lat: 23.04, lng: 84.54 },
  { name: 'Simdega', nameHi: 'सिमडेगा', stateCode: 'JH', lat: 22.62, lng: 84.5 },
  { name: 'Khunti', nameHi: 'खूंटी', stateCode: 'JH', lat: 23.07, lng: 85.28 },
  { name: 'West Singhbhum', nameHi: 'पश्चिमी सिंहभूम', stateCode: 'JH', lat: 22.55, lng: 85.8 },
  { name: 'Saraikela-Kharsawan', nameHi: 'सरायकेला-खरसावां', stateCode: 'JH', lat: 22.7, lng: 85.93 },
  { name: 'East Singhbhum', nameHi: 'पूर्वी सिंहभूम', stateCode: 'JH', lat: 22.72, lng: 86.35 },
];

export const DISTRICT_GEO_MAP = new Map<string, DistrictGeoPoint>(
  BIHAR_JHARKHAND_DISTRICTS.map((d) => [d.name.toLowerCase(), d]),
);

export function lookupDistrictGeo(name: string, stateCode?: StateCode): DistrictGeoPoint | undefined {
  const byName = DISTRICT_GEO_MAP.get(name.trim().toLowerCase());
  if (byName && (!stateCode || byName.stateCode === stateCode)) return byName;
  return byName;
}

/** Approximate river paths [lng, lat][] for visual geographic orientation. */
export const MAJOR_RIVERS: { name: string; points: [number, number][] }[] = [
  {
    name: 'Ganga',
    points: [
      [83.85, 25.58],
      [84.42, 25.71],
      [85.14, 25.63],
      [85.65, 25.49],
      [86.13, 25.37],
      [86.52, 25.36],
      [86.98, 25.27],
      [87.48, 25.32],
      [87.85, 25.12],
    ],
  },
  {
    name: 'Son',
    points: [
      [83.78, 24.53],
      [84.18, 24.85],
      [84.55, 25.15],
      [84.85, 25.48],
      [84.95, 25.68],
    ],
  },
  {
    name: 'Koshi',
    points: [
      [86.93, 26.52],
      [86.78, 26.15],
      [86.65, 25.78],
      [86.88, 25.52],
      [87.22, 25.41],
    ],
  },
  {
    name: 'Subarnarekha',
    points: [
      [85.29, 23.3],
      [85.82, 23.1],
      [86.18, 22.82],
      [86.48, 22.58],
      [86.72, 22.28],
    ],
  },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

/**
 * Clips a convex polygon against a half-plane `(p - mid) · normal <= 0`
 * (Sutherland-Hodgman) to generate crisp Voronoi district cells inside each state.
 */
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
        ? poly.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ') + ' Z'
        : '';
    return { name: site.name, path };
  });
}
