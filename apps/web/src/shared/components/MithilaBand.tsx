import { useId } from 'react';

const HALDI = '#E0A21B';

/** Horizontal Mithila double-line border with kachni hatching and fish motif every 160px. */
export function MithilaBand({
  className,
  fishColor = '#1F2E5A',
}: {
  className?: string;
  fishColor?: string;
}) {
  const id = useId();
  const hatches: number[] = [];
  for (let x = -8; x < 160; x += 6) if (x < 52 || x > 104) hatches.push(x);
  return (
    <svg aria-hidden="true" focusable="false" className={className} width="100%" height="16">
      <defs>
        <pattern id={id} width="160" height="16" patternUnits="userSpaceOnUse">
          <line x1="0" y1="2.5" x2="160" y2="2.5" stroke={HALDI} strokeWidth="1.2" />
          <line x1="0" y1="13.5" x2="160" y2="13.5" stroke={HALDI} strokeWidth="1.2" />
          {hatches.map((x) => (
            <line
              key={x}
              x1={x}
              y1="3.6"
              x2={x + 7}
              y2="12.4"
              stroke={HALDI}
              strokeWidth="0.9"
              strokeOpacity="0.78"
            />
          ))}
          <g transform="translate(78 8) rotate(-90)">
            <path d="M0 -14 C5.2 -9 5.2 5 0 9.5 C-5.2 5 -5.2 -9 0 -14 Z" fill={HALDI} />
            <path d="M0 8.5 L4.6 16 L0 13.6 L-4.6 16 Z" fill={HALDI} />
            <circle cx="0" cy="-8.6" r="1.25" fill={fishColor} />
            <path
              d="M-2.6 -3.4 Q0 -1.4 2.6 -3.4 M-2.6 0.8 Q0 2.8 2.6 0.8"
              stroke={fishColor}
              strokeWidth="0.8"
              fill="none"
            />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="16" fill={`url(#${id})`} />
    </svg>
  );
}
