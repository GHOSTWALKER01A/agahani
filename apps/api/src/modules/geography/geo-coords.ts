import { INDIAN_STATES, STATE_CENTROIDS, STATE_NAME, type StateCode } from '@agahani/shared';

const STATE_BY_LOWER_NAME = new Map<string, StateCode>(
  INDIAN_STATES.map((s) => [s.name.toLowerCase(), s.code]),
);

export const CITY_COORDS: Record<
  string,
  { lat: number; lng: number; district: string; stateCode: StateCode }
> = {
  jamshedpur: { lat: 22.8046, lng: 86.2029, district: 'East Singhbhum', stateCode: 'JH' },
  kadma: { lat: 22.796, lng: 86.165, district: 'East Singhbhum', stateCode: 'JH' },
  sonari: { lat: 22.815, lng: 86.156, district: 'East Singhbhum', stateCode: 'JH' },
  bistupur: { lat: 22.792, lng: 86.184, district: 'East Singhbhum', stateCode: 'JH' },
  telco: { lat: 22.769, lng: 86.245, district: 'East Singhbhum', stateCode: 'JH' },
  ranchi: { lat: 23.3441, lng: 85.3096, district: 'Ranchi', stateCode: 'JH' },
  dhanbad: { lat: 23.7957, lng: 86.4304, district: 'Dhanbad', stateCode: 'JH' },
  bokaro: { lat: 23.6693, lng: 86.1511, district: 'Bokaro', stateCode: 'JH' },
  garhwa: { lat: 24.1544, lng: 83.7995, district: 'Garhwa', stateCode: 'JH' },
  'nagar untari': { lat: 24.281, lng: 83.504, district: 'Garhwa', stateCode: 'JH' },
  daltonganj: { lat: 24.0419, lng: 84.0708, district: 'Palamu', stateCode: 'JH' },
  medininagar: { lat: 24.0419, lng: 84.0708, district: 'Palamu', stateCode: 'JH' },
  hazaribagh: { lat: 23.9925, lng: 85.3637, district: 'Hazaribagh', stateCode: 'JH' },
  deoghar: { lat: 24.4828, lng: 86.6958, district: 'Deoghar', stateCode: 'JH' },
  giridih: { lat: 24.1854, lng: 86.3005, district: 'Giridih', stateCode: 'JH' },
  chaibasa: { lat: 22.5513, lng: 85.8042, district: 'West Singhbhum', stateCode: 'JH' },
  patna: { lat: 25.5941, lng: 85.1376, district: 'Patna', stateCode: 'BR' },
  bhagalpur: { lat: 25.2425, lng: 86.9842, district: 'Bhagalpur', stateCode: 'BR' },
  darbhanga: { lat: 26.1542, lng: 85.8918, district: 'Darbhanga', stateCode: 'BR' },
  sasaram: { lat: 24.9462, lng: 84.0167, district: 'Rohtas', stateCode: 'BR' },
  muzaffarpur: { lat: 26.1209, lng: 85.3647, district: 'Muzaffarpur', stateCode: 'BR' },
  gaya: { lat: 24.7914, lng: 85.0002, district: 'Gaya', stateCode: 'BR' },
  madhubani: { lat: 26.3537, lng: 86.0717, district: 'Madhubani', stateCode: 'BR' },
  purnia: { lat: 25.7771, lng: 87.4753, district: 'Purnia', stateCode: 'BR' },
  katihar: { lat: 25.5416, lng: 87.5719, district: 'Katihar', stateCode: 'BR' },
  begusarai: { lat: 25.4182, lng: 86.1272, district: 'Begusarai', stateCode: 'BR' },
  raipur: { lat: 21.2514, lng: 81.6296, district: 'Raipur', stateCode: 'CG' },
  bilaspur: { lat: 22.0797, lng: 82.1409, district: 'Bilaspur', stateCode: 'CG' },
  bhubaneswar: { lat: 20.2961, lng: 85.8245, district: 'Khordha', stateCode: 'OD' },
  cuttack: { lat: 20.4625, lng: 85.883, district: 'Cuttack', stateCode: 'OD' },
  sambalpur: { lat: 21.4669, lng: 83.9812, district: 'Sambalpur', stateCode: 'OD' },
  kolkata: { lat: 22.5726, lng: 88.3639, district: 'Kolkata', stateCode: 'WB' },
  siliguri: { lat: 26.7271, lng: 88.3953, district: 'Darjeeling', stateCode: 'WB' },
  lucknow: { lat: 26.8467, lng: 80.9462, district: 'Lucknow', stateCode: 'UP' },
  varanasi: { lat: 25.3176, lng: 82.9739, district: 'Varanasi', stateCode: 'UP' },
  delhi: { lat: 28.6139, lng: 77.209, district: 'New Delhi', stateCode: 'DL' },
  mumbai: { lat: 19.076, lng: 72.8777, district: 'Mumbai', stateCode: 'MH' },
  bengaluru: { lat: 12.9716, lng: 77.5946, district: 'Bengaluru Urban', stateCode: 'KA' },
};

export const PINCODE_FALLBACKS: Record<
  string,
  { city: string; district: string; stateCode: StateCode; lat: number; lng: number }
> = {
  '831005': {
    city: 'Jamshedpur',
    district: 'East Singhbhum',
    stateCode: 'JH',
    lat: 22.796,
    lng: 86.165,
  },
  '831011': {
    city: 'Jamshedpur',
    district: 'East Singhbhum',
    stateCode: 'JH',
    lat: 22.815,
    lng: 86.156,
  },
  '831001': {
    city: 'Jamshedpur',
    district: 'East Singhbhum',
    stateCode: 'JH',
    lat: 22.792,
    lng: 86.184,
  },
  '831004': {
    city: 'Jamshedpur',
    district: 'East Singhbhum',
    stateCode: 'JH',
    lat: 22.769,
    lng: 86.245,
  },
};

export function resolveStateCode(raw?: string | null, pincode?: string): StateCode {
  if (raw) {
    const t = raw.trim();
    const upper = t.toUpperCase() as StateCode;
    if (upper in STATE_NAME) return upper;
    const match = STATE_BY_LOWER_NAME.get(t.toLowerCase());
    if (match) return match;
  }
  if (pincode) {
    if (
      pincode.startsWith('80') ||
      pincode.startsWith('81') ||
      pincode.startsWith('84') ||
      pincode.startsWith('85')
    )
      return 'BR';
    if (pincode.startsWith('82') || pincode.startsWith('83')) return 'JH';
    if (pincode.startsWith('49')) return 'CG';
    if (pincode.startsWith('75') || pincode.startsWith('76') || pincode.startsWith('77'))
      return 'OD';
    if (
      pincode.startsWith('70') ||
      pincode.startsWith('71') ||
      pincode.startsWith('72') ||
      pincode.startsWith('73') ||
      pincode.startsWith('74')
    )
      return 'WB';
    if (pincode.startsWith('2')) return 'UP';
    if (pincode.startsWith('11')) return 'DL';
  }
  return 'JH';
}

export function inferCoordsForLocation(
  city?: string | null,
  district?: string | null,
  stateCode?: StateCode,
  pincode?: string,
): { lat: number; lng: number } {
  if (pincode && PINCODE_FALLBACKS[pincode]) {
    const p = PINCODE_FALLBACKS[pincode]!;
    return { lat: p.lat, lng: p.lng };
  }
  for (const cand of [city, district]) {
    if (!cand) continue;
    const hit = CITY_COORDS[cand.trim().toLowerCase()];
    if (hit) return { lat: hit.lat, lng: hit.lng };
  }
  if (pincode) {
    if (pincode.startsWith('831')) return { lat: 22.8046, lng: 86.2029 };
    if (pincode.startsWith('834')) return { lat: 23.3441, lng: 85.3096 };
    if (pincode.startsWith('826')) return { lat: 23.7957, lng: 86.4304 };
    if (pincode.startsWith('822')) return { lat: 24.0419, lng: 84.0708 };
    if (pincode.startsWith('800') || pincode.startsWith('801'))
      return { lat: 25.5941, lng: 85.1376 };
    if (pincode.startsWith('812') || pincode.startsWith('813'))
      return { lat: 25.2425, lng: 86.9842 };
    if (pincode.startsWith('846')) return { lat: 26.1542, lng: 85.8918 };
    if (pincode.startsWith('821')) return { lat: 24.9462, lng: 84.0167 };
  }
  const sc = stateCode && stateCode in STATE_CENTROIDS ? stateCode : 'JH';
  const c = STATE_CENTROIDS[sc];
  return { lat: c.lat, lng: c.lng };
}
