'use client';

import type { PublicProductSlug } from '@agahani/shared';

export type WindowKind =
  | 'rice-short'
  | 'rice-medium'
  | 'dal-arhar'
  | 'dal-chana'
  | 'flour-besan'
  | 'flour-sattu'
  | 'makhana';

export interface PackTheme {
  bg: string;
  crimp: string;
  lattice: string;
  latticeDot: string;
  accentText: string;
  subtitleEn: string;
  subtitleHi: string;
  windowKind: WindowKind;
  windowBg: string;
  sealLabelEn: string;
  sealLabelHi: string;
  craftIcon: 'grain' | 'no-polish' | 'leaf';
  craftEn: string;
  craftHi: string;
  dateClaimEn: string;
  dateClaimHi: string;
  unitPriceMode?: 'per-kg' | 'unit';
}

export const PACK_THEMES: Record<PublicProductSlug, PackTheme> = {
  'katarni-rice': {
    bg: '#1E2858',
    crimp: '#151C42',
    lattice: '#253164',
    latticeDot: '#2A3672',
    accentText: '#1E2858',
    subtitleEn: 'Aromatic short-grain rice from Bhagalpur',
    subtitleHi: 'भागलपुर का सुगंधित छोटा दाना चावल',
    windowKind: 'rice-short',
    windowBg: '#DCCFB2',
    sealLabelEn: 'Milled on',
    sealLabelHi: 'मिलिंग की तारीख',
    craftIcon: 'grain',
    craftEn: 'Milled in small lots',
    craftHi: 'छोटी खेप में कुटाई',
    dateClaimEn: 'Milling date on every pack',
    dateClaimHi: 'हर पैक पर मिलिंग तारीख',
  },
  'everyday-rice': {
    bg: '#1D305C',
    crimp: '#132142',
    lattice: '#253B6E',
    latticeDot: '#2C457D',
    accentText: '#1D305C',
    subtitleEn: 'Medium-grain Swarna rice for daily dal-bhaat',
    subtitleHi: 'रोज़ के दाल-भात के लिए मध्यम दाने का चावल',
    windowKind: 'rice-medium',
    windowBg: '#DFD4B8',
    sealLabelEn: 'Milled on',
    sealLabelHi: 'मिलिंग की तारीख',
    craftIcon: 'grain',
    craftEn: 'Milled in small lots',
    craftHi: 'छोटी खेप में कुटाई',
    dateClaimEn: 'Milling date on every pack',
    dateClaimHi: 'हर पैक पर मिलिंग तारीख',
  },
  'tur-dal': {
    bg: '#5E1717',
    crimp: '#451010',
    lattice: '#6A1E1C',
    latticeDot: '#7A2A26',
    accentText: '#5E1717',
    subtitleEn: 'Split pigeon pea (tur)',
    subtitleHi: 'बिना पॉलिश की अरहर (तूर) दाल',
    windowKind: 'dal-arhar',
    windowBg: '#C98516',
    sealLabelEn: 'Milled on',
    sealLabelHi: 'मिलिंग की तारीख',
    craftIcon: 'no-polish',
    craftEn: 'No oil or water polish',
    craftHi: 'बिना तेल या पानी पॉलिश',
    dateClaimEn: 'Milling date on every pack',
    dateClaimHi: 'हर पैक पर मिलिंग तारीख',
  },
  'chana-dal': {
    bg: '#662214',
    crimp: '#4A170C',
    lattice: '#752A1A',
    latticeDot: '#853322',
    accentText: '#662214',
    subtitleEn: 'Unpolished split desi chana',
    subtitleHi: 'बिना पॉलिश की देसी चना दाल',
    windowKind: 'dal-chana',
    windowBg: '#B87812',
    sealLabelEn: 'Milled on',
    sealLabelHi: 'मिलिंग की तारीख',
    craftIcon: 'no-polish',
    craftEn: 'No oil or water polish',
    craftHi: 'बिना तेल या पानी पॉलिश',
    dateClaimEn: 'Milling date on every pack',
    dateClaimHi: 'हर पैक पर मिलिंग तारीख',
  },
  besan: {
    bg: '#4B320D',
    crimp: '#342107',
    lattice: '#5B3E13',
    latticeDot: '#6B4A18',
    accentText: '#4B320D',
    subtitleEn: 'Stone-milled from whole desi chana',
    subtitleHi: 'साबुत देसी चने से चक्की में पिसा बेसन',
    windowKind: 'flour-besan',
    windowBg: '#E6C86B',
    sealLabelEn: 'Milled on',
    sealLabelHi: 'मिलिंग की तारीख',
    craftIcon: 'leaf',
    craftEn: '100% whole desi chana',
    craftHi: '100% साबुत देसी चना',
    dateClaimEn: 'Milling date on every pack',
    dateClaimHi: 'हर पैक पर मिलिंग तारीख',
  },
  sattu: {
    bg: '#3E2519',
    crimp: '#2B180F',
    lattice: '#4C2F21',
    latticeDot: '#5C3B2B',
    accentText: '#3E2519',
    subtitleEn: 'Slow-roasted chana flour',
    subtitleHi: 'धीमी आंच पर भुने देसी चने का सत्तू',
    windowKind: 'flour-sattu',
    windowBg: '#CEA86D',
    sealLabelEn: 'Milled on',
    sealLabelHi: 'मिलिंग की तारीख',
    craftIcon: 'grain',
    craftEn: 'Slow-roasted small lots',
    craftHi: 'धीमी आंच पर भुना सत्तू',
    dateClaimEn: 'Milling date on every pack',
    dateClaimHi: 'हर पैक पर मिलिंग तारीख',
  },
  makhana: {
    bg: '#173F37',
    crimp: '#0F2E28',
    lattice: '#1D4A41',
    latticeDot: '#245A4F',
    accentText: '#173F37',
    subtitleEn: 'Popped fox nut, ready to roast',
    subtitleHi: '5-सुता ग्रेड मखाना, भुनने के लिए तैयार',
    windowKind: 'makhana',
    windowBg: '#CDBB98',
    sealLabelEn: 'Popped on',
    sealLabelHi: 'तैयार होने की तारीख',
    craftIcon: 'leaf',
    craftEn: 'Single ingredient, nothing added',
    craftHi: 'केवल एक सामग्री, कुछ मिलावट नहीं',
    dateClaimEn: 'Popping date on every pack',
    dateClaimHi: 'हर पैक पर तैयार तारीख',
    unitPriceMode: 'unit',
  },
};

export function MakhanaPatternDefs({ uid, windowBg }: { uid: string; windowBg: string }) {
  return (
    <>
      <radialGradient id={`mk-${uid}`} cx="0.38" cy="0.35" r="0.68">
        <stop offset="0" stopColor="#FFFDF7" />
        <stop offset="0.65" stopColor="#F5EEE0" />
        <stop offset="1" stopColor="#D8C8AA" />
      </radialGradient>
      <pattern id={`fill-makhana-${uid}`} width="110" height="110" patternUnits="userSpaceOnUse">
        <rect width="110" height="110" fill={windowBg} />
        {[
          [20, 20, 15.5, 14.2],
          [56, 16, 16.8, 15.5],
          [92, 24, 14.8, 13.8],
          [38, 48, 17.5, 16.2],
          [78, 54, 16.0, 14.8],
          [14, 72, 14.5, 13.5],
          [52, 84, 16.5, 15.2],
          [90, 92, 17.2, 16.0],
          [22, 98, 15.0, 14.0],
          [102, 60, 14.2, 13.2],
        ].map(([cx, cy, rx, ry], idx) => (
          <g key={idx}>
            <ellipse
              cx={cx}
              cy={cy}
              rx={rx}
              ry={ry}
              fill={`url(#mk-${uid})`}
              stroke="#B39C74"
              strokeWidth="0.9"
            />
            <ellipse
              cx={(cx as number) - 4}
              cy={(cy as number) + 3}
              rx="1.9"
              ry="1.3"
              fill="#8C5B36"
              opacity="0.85"
            />
            <ellipse
              cx={(cx as number) + 5}
              cy={(cy as number) - 2}
              rx="1.4"
              ry="1.7"
              fill="#8C5B36"
              opacity="0.85"
            />
          </g>
        ))}
      </pattern>
    </>
  );
}

/** Shared SVG <defs> for the Mithila pouch frame, crimp, lattice, and window gloss. */
export function MithilaFrameDefs({ uid, theme }: { uid: string; theme: PackTheme }) {
  return (
    <>
      <pattern id={`lat-${uid}`} width="52" height="52" patternUnits="userSpaceOnUse">
        <path
          d="M10 10 Q10.5 15.2 15.7 15.7 Q15.2 10.5 10 10 Z M10 10 Q4.8 10.5 4.3 15.7 Q9.5 15.2 10 10 Z M10 10 Q9.5 4.8 4.3 4.3 Q4.8 9.5 10 10 Z M10 10 Q15.2 9.5 15.7 4.3 Q10.5 4.8 10 10 Z M36 36 Q36.5 41.2 41.7 41.7 Q41.2 36.5 36 36 Z M36 36 Q30.8 36.5 30.3 41.7 Q35.5 41.2 36 36 Z M36 36 Q35.5 30.8 30.3 30.3 Q30.8 35.5 36 36 Z M36 36 Q41.2 35.5 41.7 30.3 Q36.5 30.8 36 36 Z"
          fill={theme.lattice}
        />
        <circle cx="36" cy="10" r="1.4" fill={theme.latticeDot} />
        <circle cx="10" cy="36" r="1.4" fill={theme.latticeDot} />
      </pattern>

      <pattern id={`crimp-${uid}`} width="5" height="30" patternUnits="userSpaceOnUse">
        <line
          x1="2.5"
          y1="6"
          x2="2.5"
          y2="25"
          stroke={theme.latticeDot}
          strokeWidth="1.2"
          opacity="0.65"
        />
      </pattern>

      <pattern id={`tri-${uid}`} width="28" height="22" patternUnits="userSpaceOnUse">
        <polygon points="0,2 7,13 14,2" fill="#E9A21A" />
        <polygon points="14,2 21,13 28,2" fill="#F6EFDF" />
        <circle cx="7" cy="17.5" r="1.4" fill="#F6EFDF" />
        <circle cx="21" cy="17.5" r="1.4" fill="#E9A21A" />
      </pattern>

      <pattern id={`vine-${uid}`} width="24" height="46" patternUnits="userSpaceOnUse">
        <path
          d="M12 0 Q17 11.5 17 12 Q17 23 12 23 Q7 34.5 7 35 Q7 46 12 46"
          fill="none"
          stroke="#E9A21A"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path d="M17 11.5 Q22.8 11.3 24.5 5.7 Q18.6 5.9 17 11.5 Z" fill="#E9A21A" />
        <path d="M7 34.5 Q5.4 28.9 -0.5 28.7 Q1.2 34.3 7 34.5 Z" fill="#E9A21A" />
        <circle cx="6.5" cy="23" r="2.6" fill="#F6EFDF" />
        <circle cx="6.5" cy="23" r="1.1" fill="#C8331E" />
        <circle cx="17.5" cy="0" r="2.6" fill="#F6EFDF" />
        <circle cx="17.5" cy="0" r="1.1" fill="#C8331E" />
        <circle cx="17.5" cy="46" r="2.6" fill="#F6EFDF" />
        <circle cx="17.5" cy="46" r="1.1" fill="#C8331E" />
      </pattern>

      <radialGradient id={`vg-${uid}`} cx="0.5" cy="0.55" r="0.62">
        <stop offset="0.55" stopColor="#1A1206" stopOpacity="0" />
        <stop offset="1" stopColor="#1A1206" stopOpacity="0.42" />
      </radialGradient>
      <linearGradient id={`gl-${uid}`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
        <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.34" />
        <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
      </linearGradient>
    </>
  );
}

/** Shared Mithila outer frame, background lattice, crimp band, side diamond lozenges, and corner lotus medallions. */
export function MithilaFrameArtwork({
  uid,
  theme,
  hasHangHole,
}: {
  uid: string;
  theme: PackTheme;
  hasHangHole: boolean;
}) {
  return (
    <>
      <rect x="0" y="0" width="640" height="960" fill={theme.bg} />
      <rect x="0" y="30" width="640" height="930" fill={`url(#lat-${uid})`} />

      {/* Top heat-seal crimp band */}
      <rect x="0" y="0" width="640" height="30" fill={theme.crimp} />
      <rect x="0" y="0" width="640" height="30" fill={`url(#crimp-${uid})`} />
      {hasHangHole && (
        <circle cx="320" cy="15" r="6.5" fill="#F4EFE4" stroke="#1C1714" strokeWidth="1" />
      )}

      {/* Top & bottom Mithila triangle bands */}
      <rect x="14" y="32" width="612" height="22" fill="#C8331E" />
      <rect x="14" y="32" width="612" height="22" fill={`url(#tri-${uid})`} />
      <path d="M14 32 H626 M14 54 H626" fill="none" stroke="#1C1714" strokeWidth="1.6" />

      <rect x="14" y="916" width="612" height="22" fill="#C8331E" />
      <rect x="14" y="916" width="612" height="22" fill={`url(#tri-${uid})`} />
      <path d="M14 916 H626 M14 938 H626" fill="none" stroke="#1C1714" strokeWidth="1.6" />

      {/* Left & right Mithila vine borders */}
      <rect x="16" y="54" width="24" height="862" fill={theme.crimp} />
      <rect x="16" y="54" width="24" height="862" fill={`url(#vine-${uid})`} />
      <path d="M16 54 V916 M40 54 V916" fill="none" stroke="#E9A21A" strokeWidth="1.4" />

      <rect x="600" y="54" width="24" height="862" fill={theme.crimp} />
      <rect x="600" y="54" width="24" height="862" fill={`url(#vine-${uid})`} />
      <path d="M624 54 V916 M600 54 V916" fill="none" stroke="#E9A21A" strokeWidth="1.4" />

      {/* Side diamond lozenges */}
      <rect x="16" y="470" width="24" height="30" fill={theme.bg} />
      <path
        d="M28 469 L39 485 L28 501 L17 485 Z"
        fill="#C8331E"
        stroke="#E9A21A"
        strokeWidth="1.4"
      />
      <path d="M28 476 L34 485 L28 494 L22 485 Z" fill="#E9A21A" />
      <circle cx="28" cy="485" r="2.2" fill="#F6EFDF" />

      <rect x="600" y="470" width="24" height="30" fill={theme.bg} />
      <path
        d="M612 469 L623 485 L612 501 L601 485 Z"
        fill="#C8331E"
        stroke="#E9A21A"
        strokeWidth="1.4"
      />
      <path d="M612 476 L618 485 L612 494 L606 485 Z" fill="#E9A21A" />
      <circle cx="612" cy="485" r="2.2" fill="#F6EFDF" />

      {/* Four corner lotus medallions */}
      <g stroke="#1C1714" strokeWidth="1" strokeLinejoin="round">
        <path
          d="M48.9 55.4 Q58.8 63.3 70.6 58.8 Q60.7 51 48.9 55.4 Z M46.4 60.4 Q49.8 72.5 61.9 75.9 Q58.5 63.8 46.4 60.4 Z M41.4 62.9 Q37 74.7 44.8 84.6 Q49.3 72.8 41.4 62.9 Z"
          fill="#C8331E"
        />
        <path
          d="M48 58.1 Q55 68.6 67.6 68.1 Q60.6 57.6 48 58.1 Z M44.1 62 Q43.6 74.6 54.1 81.6 Q54.6 69 44.1 62 Z"
          fill="#E9A21A"
        />
        <path d="M40 54 L51 54 A11 11 0 0 1 40 65 Z" fill="#F6EFDF" />
        <circle cx="43.5" cy="57.5" r="2.2" fill="#C8331E" stroke="none" />

        <path
          d="M591.1 55.4 Q579.3 51 569.4 58.8 Q581.2 63.3 591.1 55.4 Z M593.6 60.4 Q581.5 63.8 578.1 75.9 Q590.2 72.5 593.6 60.4 Z M598.6 62.9 Q590.7 72.8 595.2 84.6 Q603 74.7 598.6 62.9 Z"
          fill="#C8331E"
        />
        <path
          d="M592 58.1 Q579.4 57.6 572.4 68.1 Q585 68.6 592 58.1 Z M595.9 62 Q585.4 69 585.9 81.6 Q596.4 74.6 595.9 62 Z"
          fill="#E9A21A"
        />
        <path d="M600 54 L589 54 A11 11 0 0 0 600 65 Z" fill="#F6EFDF" />
        <circle cx="596.5" cy="57.5" r="2.2" fill="#C8331E" stroke="none" />

        <path
          d="M48.9 914.6 Q60.7 919 70.6 911.2 Q58.8 906.7 48.9 914.6 Z M46.4 909.6 Q58.5 906.2 61.9 894.1 Q49.8 897.5 46.4 909.6 Z M41.4 907.1 Q49.3 897.2 44.8 885.4 Q37 895.3 41.4 907.1 Z"
          fill="#C8331E"
        />
        <path
          d="M48 911.9 Q60.6 912.4 67.6 901.9 Q55 901.4 48 911.9 Z M44.1 908 Q54.6 901 54.1 888.4 Q43.6 895.4 44.1 908 Z"
          fill="#E9A21A"
        />
        <path d="M40 916 L51 916 A11 11 0 0 0 40 905 Z" fill="#F6EFDF" />
        <circle cx="43.5" cy="912.5" r="2.2" fill="#C8331E" stroke="none" />

        <path
          d="M591.1 914.6 Q581.2 906.7 569.4 911.2 Q579.3 919 591.1 914.6 Z M593.6 909.6 Q590.2 897.5 578.1 894.1 Q581.5 906.2 593.6 909.6 Z M598.6 907.1 Q603 895.3 595.2 885.4 Q590.7 897.2 598.6 907.1 Z"
          fill="#C8331E"
        />
        <path
          d="M592 911.9 Q585 901.4 572.4 901.9 Q579.4 912.4 592 911.9 Z M595.9 908 Q596.4 895.4 585.9 888.4 Q585.4 901 595.9 908 Z"
          fill="#E9A21A"
        />
        <path d="M600 916 L589 916 A11 11 0 0 1 600 905 Z" fill="#F6EFDF" />
        <circle cx="596.5" cy="912.5" r="2.2" fill="#C8331E" stroke="none" />
      </g>
    </>
  );
}
