import { useId } from 'react';

const HALDI = '#E0A21B';
const NEEL = '#1F2E5A';

/**
 * Vertical Mithila (Madhubani) border: a double line with kachni hatching and a fish — the
 * traditional sign of plenty — every 160px. Decorative only.
 */
export function MithilaBorder({ className }: { className?: string }) {
  const id = `mb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const hatches: number[] = [];
  for (let y = -8; y < 160; y += 6) if (y < 52 || y > 104) hatches.push(y);
  return (
    <svg aria-hidden focusable="false" className={className} width="16" height="100%">
      <defs>
        <pattern id={id} width="16" height="160" patternUnits="userSpaceOnUse">
          <line x1="2.5" y1="0" x2="2.5" y2="160" stroke={HALDI} strokeWidth="1.2" />
          <line x1="13.5" y1="0" x2="13.5" y2="160" stroke={HALDI} strokeWidth="1.2" />
          {hatches.map((y) => (
            <line
              key={y}
              x1="3.6"
              y1={y}
              x2="12.4"
              y2={y + 7}
              stroke={HALDI}
              strokeWidth="0.9"
              strokeOpacity="0.7"
            />
          ))}
          <g transform="translate(8 78)">
            <path d="M0 -14 C5.2 -9 5.2 5 0 9.5 C-5.2 5 -5.2 -9 0 -14 Z" fill={HALDI} />
            <path d="M0 8.5 L4.6 16 L0 13.6 L-4.6 16 Z" fill={HALDI} />
            <circle cx="0" cy="-8.6" r="1.25" fill={NEEL} />
            <path
              d="M-2.6 -3.4 Q0 -1.4 2.6 -3.4 M-2.6 0.8 Q0 2.8 2.6 0.8 M-2 4.6 Q0 6.2 2 4.6"
              stroke={NEEL}
              strokeWidth="0.8"
              fill="none"
            />
          </g>
        </pattern>
      </defs>
      <rect width="16" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
