import { useId } from 'react';

const body = 'M126 58L100 70L84 82L69 99L58 120L52 141L49 160L49 188L58 246L60 248L76 311L78 313L88 351L116 433L119 437L124 455L148 519L196 631L218 678L222 683L223 692L234 707L237 718L280 798L314 854L380 950L409 983L423 995L440 1005L469 1014L496 1014L515 1010L534 1001L563 978L579 960L632 886L684 802L719 738L752 673L790 590L823 510L861 405L904 263L913 223L918 182L917 150L910 123L897 104L887 97L876 95L862 96L847 101L818 121L796 143L778 167L773 171L757 194L721 238L707 259L692 275L676 298L618 372L613 376L611 381L580 418L487 537L480 537L241 234L241 227L260 215L285 203L336 183L389 169L458 158L477 150L490 138L495 127L496 114L494 105L489 95L480 85L467 76L439 64L386 49L334 40L295 37L227 38L179 44Z';
const hook = 'M0 0H520V150C430 175 330 185 240 232C170 280 125 340 122 440L0 470Z';
const fold = 'M238 232L484 548C450 592 405 655 365 695C325 728 270 738 235 710C215 685 160 560 123 440C115 340 165 275 238 232Z';

function Mark() {
  const id = useId();
  const stop = (offset, name) => <stop offset={offset} style={{ stopColor: `var(--${name})` }} />;
  return (
    <svg viewBox="0 0 960 1040" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} gradientUnits="userSpaceOnUse" x1="860" y1="100" x2="460" y2="1010">
          {stop(0, 'logo-tip')}{stop(0.45, 'logo-mid')}{stop(1, 'logo-base')}
        </linearGradient>
        <linearGradient id={`${id}h`} gradientUnits="userSpaceOnUse" x1="60" y1="0" x2="480" y2="0">
          {stop(0, 'logo-base')}{stop(1, 'logo-mid')}
        </linearGradient>
        <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="120" y1="0" x2="480" y2="0">
          {stop(0, 'logo-shadow')}{stop(1, 'logo-fold')}
        </linearGradient>
        <clipPath id={`${id}c`}><path d={body} /></clipPath>
      </defs>
      <path d={body} fill={`url(#${id}a)`} />
      <path d={hook} fill={`url(#${id}h)`} clipPath={`url(#${id}c)`} />
      <path d={fold} fill={`url(#${id}f)`} />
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
