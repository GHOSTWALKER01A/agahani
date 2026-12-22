export const STATE_CODES = [
  'AN',
  'AP',
  'AR',
  'AS',
  'BR',
  'CH',
  'CG',
  'DH',
  'DL',
  'GA',
  'GJ',
  'HR',
  'HP',
  'JK',
  'JH',
  'KA',
  'KL',
  'LA',
  'LD',
  'MP',
  'MH',
  'MN',
  'ML',
  'MZ',
  'NL',
  'OD',
  'PY',
  'PB',
  'RJ',
  'SK',
  'TN',
  'TS',
  'TR',
  'UP',
  'UK',
  'WB',
] as const;

export type StateCode = (typeof STATE_CODES)[number];

export interface IndianState {
  code: StateCode;
  name: string;
  nameHi: string;
  kind: 'STATE' | 'UT';
}

export const INDIAN_STATES: readonly IndianState[] = [
  {
    code: 'AN',
    name: 'Andaman and Nicobar Islands',
    nameHi: 'अंडमान और निकोबार द्वीपसमूह',
    kind: 'UT',
  },
  { code: 'AP', name: 'Andhra Pradesh', nameHi: 'आंध्र प्रदेश', kind: 'STATE' },
  { code: 'AR', name: 'Arunachal Pradesh', nameHi: 'अरुणाचल प्रदेश', kind: 'STATE' },
  { code: 'AS', name: 'Assam', nameHi: 'असम', kind: 'STATE' },
  { code: 'BR', name: 'Bihar', nameHi: 'बिहार', kind: 'STATE' },
  { code: 'CH', name: 'Chandigarh', nameHi: 'चंडीगढ़', kind: 'UT' },
  { code: 'CG', name: 'Chhattisgarh', nameHi: 'छत्तीसगढ़', kind: 'STATE' },
  {
    code: 'DH',
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    nameHi: 'दादरा और नगर हवेली और दमन और दीव',
    kind: 'UT',
  },
  { code: 'DL', name: 'Delhi', nameHi: 'दिल्ली', kind: 'UT' },
  { code: 'GA', name: 'Goa', nameHi: 'गोवा', kind: 'STATE' },
  { code: 'GJ', name: 'Gujarat', nameHi: 'गुजरात', kind: 'STATE' },
  { code: 'HR', name: 'Haryana', nameHi: 'हरियाणा', kind: 'STATE' },
  { code: 'HP', name: 'Himachal Pradesh', nameHi: 'हिमाचल प्रदेश', kind: 'STATE' },
  { code: 'JK', name: 'Jammu and Kashmir', nameHi: 'जम्मू और कश्मीर', kind: 'UT' },
  { code: 'JH', name: 'Jharkhand', nameHi: 'झारखंड', kind: 'STATE' },
  { code: 'KA', name: 'Karnataka', nameHi: 'कर्नाटक', kind: 'STATE' },
  { code: 'KL', name: 'Kerala', nameHi: 'केरल', kind: 'STATE' },
  { code: 'LA', name: 'Ladakh', nameHi: 'लद्दाख', kind: 'UT' },
  { code: 'LD', name: 'Lakshadweep', nameHi: 'लक्षद्वीप', kind: 'UT' },
  { code: 'MP', name: 'Madhya Pradesh', nameHi: 'मध्य प्रदेश', kind: 'STATE' },
  { code: 'MH', name: 'Maharashtra', nameHi: 'महाराष्ट्र', kind: 'STATE' },
  { code: 'MN', name: 'Manipur', nameHi: 'मणिपुर', kind: 'STATE' },
  { code: 'ML', name: 'Meghalaya', nameHi: 'मेघालय', kind: 'STATE' },
  { code: 'MZ', name: 'Mizoram', nameHi: 'मिज़ोरम', kind: 'STATE' },
  { code: 'NL', name: 'Nagaland', nameHi: 'नागालैंड', kind: 'STATE' },
  { code: 'OD', name: 'Odisha', nameHi: 'ओडिशा', kind: 'STATE' },
  { code: 'PY', name: 'Puducherry', nameHi: 'पुडुचेरी', kind: 'UT' },
  { code: 'PB', name: 'Punjab', nameHi: 'पंजाब', kind: 'STATE' },
  { code: 'RJ', name: 'Rajasthan', nameHi: 'राजस्थान', kind: 'STATE' },
  { code: 'SK', name: 'Sikkim', nameHi: 'सिक्किम', kind: 'STATE' },
  { code: 'TN', name: 'Tamil Nadu', nameHi: 'तमिलनाडु', kind: 'STATE' },
  { code: 'TS', name: 'Telangana', nameHi: 'तेलंगाना', kind: 'STATE' },
  { code: 'TR', name: 'Tripura', nameHi: 'त्रिपुरा', kind: 'STATE' },
  { code: 'UP', name: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश', kind: 'STATE' },
  { code: 'UK', name: 'Uttarakhand', nameHi: 'उत्तराखंड', kind: 'STATE' },
  { code: 'WB', name: 'West Bengal', nameHi: 'पश्चिम बंगाल', kind: 'STATE' },
];

export const STATE_NAME: Record<StateCode, string> = Object.fromEntries(
  INDIAN_STATES.map((s) => [s.code, s.name]),
) as Record<StateCode, string>;

/** Agahani's sourcing belt: where FPO and farmer onboarding is focused first. */
export const SOURCING_BELT: readonly StateCode[] = ['BR', 'JH', 'CG', 'WB', 'OD'];

/** Rough India bounding box, used to catch swapped or mistyped coordinates. */
export const INDIA_BOUNDS = { minLat: 6, maxLat: 37.2, minLng: 68, maxLng: 97.5 } as const;

/** Geographic centroids for all 36 Indian states & Union Territories. */
export const STATE_CENTROIDS: Record<StateCode, { lat: number; lng: number }> = {
  AN: { lat: 11.67, lng: 92.73 },
  AP: { lat: 15.91, lng: 79.74 },
  AR: { lat: 28.21, lng: 94.72 },
  AS: { lat: 26.2, lng: 92.93 },
  BR: { lat: 25.59, lng: 85.64 },
  CH: { lat: 30.73, lng: 76.77 },
  CG: { lat: 21.27, lng: 81.86 },
  DH: { lat: 20.39, lng: 72.83 },
  DL: { lat: 28.64, lng: 77.21 },
  GA: { lat: 15.29, lng: 74.12 },
  GJ: { lat: 22.25, lng: 71.19 },
  HR: { lat: 29.05, lng: 76.08 },
  HP: { lat: 31.1, lng: 77.17 },
  JK: { lat: 33.77, lng: 76.57 },
  JH: { lat: 23.61, lng: 85.27 },
  KA: { lat: 15.31, lng: 75.71 },
  KL: { lat: 10.85, lng: 76.27 },
  LA: { lat: 34.15, lng: 77.57 },
  LD: { lat: 10.56, lng: 72.64 },
  MP: { lat: 23.47, lng: 77.94 },
  MH: { lat: 19.75, lng: 75.71 },
  MN: { lat: 24.66, lng: 93.9 },
  ML: { lat: 25.46, lng: 91.36 },
  MZ: { lat: 23.16, lng: 92.93 },
  NL: { lat: 26.15, lng: 94.56 },
  OD: { lat: 20.95, lng: 85.09 },
  PY: { lat: 11.94, lng: 79.8 },
  PB: { lat: 31.14, lng: 75.34 },
  RJ: { lat: 27.02, lng: 74.21 },
  SK: { lat: 27.53, lng: 88.51 },
  TN: { lat: 11.12, lng: 78.65 },
  TS: { lat: 18.11, lng: 79.01 },
  TR: { lat: 23.94, lng: 91.98 },
  UP: { lat: 26.84, lng: 80.94 },
  UK: { lat: 30.06, lng: 79.01 },
  WB: { lat: 22.98, lng: 87.85 },
};
