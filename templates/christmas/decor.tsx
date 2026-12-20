import type { ReactNode } from 'react';
import styles from './christmas.module.css';

// Christmas stickers and the place stamp, from the design's THEME.stickers (star, candy cane,
// bauble, gingerbread man, gift) and stamp(). Positions and sizes in % of the page.

type Placement = { x: number; y: number; size: number; rotate?: number };

function Sticker({
  x,
  y,
  size,
  rotate = 0,
  viewBox,
  children,
}: Placement & { viewBox: string; children: ReactNode }) {
  return (
    <svg
      className={styles.sticker}
      viewBox={viewBox}
      style={{ left: `${x}%`, top: `${y}%`, width: `${size}%`, rotate: `${rotate}deg` }}
      aria-hidden
    >
      {children}
    </svg>
  );
}

export function StarSticker(placement: Placement) {
  return (
    <Sticker viewBox="0 0 80 80" {...placement}>
      <path
        d="M40 8l9 20 22 3-16 15 4 22-19-11-19 11 4-22L9 31l22-3z"
        fill="#FFD45E"
        stroke="#fff"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </Sticker>
  );
}

function CandyCaneSticker(placement: Placement) {
  const cane = 'M40 90V34a14 14 0 0 0-28 0';
  return (
    <Sticker viewBox="0 0 60 100" {...placement}>
      <path d={cane} stroke="#fff" strokeWidth="18" fill="none" strokeLinecap="round" />
      <path d={cane} stroke="#C8323C" strokeWidth="11" strokeDasharray="7 7" fill="none" />
    </Sticker>
  );
}

function BaubleSticker(placement: Placement) {
  return (
    <Sticker viewBox="0 0 80 90" {...placement}>
      <circle cx="40" cy="54" r="30" fill="#C8323C" stroke="#fff" strokeWidth="4" />
      <rect x="31" y="14" width="18" height="12" rx="2" fill="#E9B949" stroke="#fff" strokeWidth="3" />
      <path d="M13 54q27 13 54 0" stroke="#FFD45E" strokeWidth="4" fill="none" />
      <circle cx="30" cy="42" r="5" fill="#fff" opacity=".6" />
    </Sticker>
  );
}

export function GingerbreadSticker(placement: Placement) {
  return (
    <Sticker viewBox="0 0 80 92" {...placement}>
      <circle cx="40" cy="20" r="14" fill="#B5713F" stroke="#fff" strokeWidth="4" />
      <path
        d="M27 34h26l18 9-4 9-14-4v12l12 20-8 7-17-17-17 17-8-7 12-20V48l-14 4-4-9z"
        fill="#B5713F"
        stroke="#fff"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle cx="35" cy="18" r="2" fill="#fff" />
      <circle cx="45" cy="18" r="2" fill="#fff" />
      <path d="M34 25q6 4 12 0" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="40" cy="44" r="2.6" fill="#C8323C" />
      <circle cx="40" cy="54" r="2.6" fill="#C8323C" />
      <path
        d="M58 44l6 3M16 47l6-3M30 76l-4 4M50 76l4 4"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </Sticker>
  );
}

function GiftSticker(placement: Placement) {
  return (
    <Sticker viewBox="0 0 80 80" {...placement}>
      <rect x="10" y="32" width="60" height="40" rx="3" fill="#1F6B4A" stroke="#fff" strokeWidth="4" />
      <rect x="6" y="22" width="68" height="14" rx="3" fill="#2E8A5F" stroke="#fff" strokeWidth="4" />
      <path d="M40 24v46" stroke="#C8323C" strokeWidth="8" />
      <path
        d="M40 22q-14-16-20-6q4 8 20 6q14-16 20-6q-4 8-20 6"
        fill="#C8323C"
        stroke="#fff"
        strokeWidth="3"
      />
    </Sticker>
  );
}

const STICKERS = [StarSticker, CandyCaneSticker, BaubleSticker, GingerbreadSticker, GiftSticker];

/** Two stickers in the bottom corners, a different pair on each page (the design's stickers[(i*2)%5]). */
export function PageStickers({ pageIndex }: { pageIndex: number }) {
  // Both indexes are taken modulo the list's length, so they always exist.
  const Right = STICKERS[(pageIndex * 2) % STICKERS.length] as (typeof STICKERS)[number];
  const Left = STICKERS[(pageIndex * 2 + 1) % STICKERS.length] as (typeof STICKERS)[number];
  return (
    <>
      <Right x={80} y={85} size={14} rotate={8} />
      <Left x={-1} y={84} size={14} rotate={-10} />
    </>
  );
}

/** Dashed cranberry stamp: a big line in the script font, a small line in caps. */
export function Stamp({
  x,
  y,
  width,
  big,
  small,
}: {
  x: number;
  y: number;
  width: number;
  big: string;
  small: string;
}) {
  return (
    <div className={styles.stamp} style={{ left: `${x}%`, top: `${y}%`, width: `${width}%` }}>
      <b>{big}</b>
      <span>{small}</span>
    </div>
  );
}
