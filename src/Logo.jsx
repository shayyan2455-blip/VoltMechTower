import { useId } from 'react';

const right = 'M182 14C196 10 200 22 196 38C180 92 150 150 120 198C110 214 92 214 82 200C66 176 52 148 44 122C60 140 76 140 92 130L158 32C165 22 172 16 182 14Z';
const fold = 'M48 62C30 76 24 98 30 100C34 118 38 116 44 122C60 140 76 140 92 130L102 115Z';
const hook = 'M8 58C4 28 26 8 58 6C88 4 116 10 116 24C116 38 86 34 66 46C46 58 32 76 30 100C20 88 10 72 8 58Z';

function Mark({ className }) {
  const id = useId();
  return (
    <svg className={className} viewBox="0 0 204 220" aria-hidden="true">
      <linearGradient id={id} x1="1" y1="0" x2="0" y2="1">
        <stop offset="0.1" style={{ stopColor: 'var(--g1)' }} />
        <stop offset="1" style={{ stopColor: 'var(--g2)' }} />
      </linearGradient>
      <path d={fold} fill={`url(#${id})`} />
      <path d={fold} fill="#000" opacity="0.5" />
      <path d={right} fill={`url(#${id})`} />
      <path d={hook} fill={`url(#${id})`} />
    </svg>
  );
}
export default function Logo({ depth = 1 }) {
  return (
    <span className="logo">
      {Array.from({ length: depth }, (_, i) => (
        <span key={i} style={{ transform: `translateZ(${-i * 3}px)`, filter: i ? 'brightness(.55)' : 'none' }}>
          <Mark />
        </span>
      )).reverse()}
    </span>
  );
}
