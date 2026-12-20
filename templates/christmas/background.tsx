import type { CSSProperties } from 'react';
import { useId } from 'react';
import styles from './christmas.module.css';
import {
  drift,
  fairyLights,
  FLAKE_ARMS,
  HEIGHT,
  PINE_SNOW,
  PINE_TREE,
  pinePines,
  ridge,
  snowfall,
  stars,
  TREE_STAR,
  treeBaubles,
  WIDTH,
  XMAS_GARLAND,
  XMAS_TREE,
} from './scenery';

// The design's bg(): pine green with fairy lights and a decorated tree (cover and route), and the
// photo pages' Christmas market at night, the fireside and Christmas Eve under the star. Drawn at the
// design's 390 × 650 and stretched to the 9:14 page (templates spec D1).
//
// The design paints its paper grain with a live SVG turbulence filter. Here it is the same baked
// WebP tile Winter uses (templates spec D3): live filters are slow on low-end phones, and the
// Instagram export can't capture url(#filter) reliably.

const PAPER = '/templates/christmas/paper.webp';
const PAPER_TILE = 128;

export type Scene = 'pine' | 'market' | 'hearth' | 'eve';

type Stop = readonly [offset: number, color: string];

// Each scene's sky, from the design's xPine, xNight, xHearth and xEve.
const SKIES: Record<Scene, readonly Stop[]> = {
  pine: [
    [0, '#1E5B45'],
    [1, '#0F3B2E'],
  ],
  market: [
    [0, '#0F1E40'],
    [1, '#2B3D72'],
  ],
  hearth: [
    [0, '#6B2420'],
    [1, '#3E1A14'],
  ],
  eve: [
    [0, '#08112B'],
    [1, '#1E2E63'],
  ],
};

const GRAIN: Record<Scene, number> = { pine: 0.12, market: 0.1, hearth: 0.12, eve: 0.1 };

// The design's snowfall per scene: how many flakes and how bright (none indoors by the fire).
const SNOWFALL: Record<Scene, { count: number; opacity: number } | null> = {
  pine: { count: 40, opacity: 0.8 },
  market: { count: 42, opacity: 0.85 },
  hearth: null,
  eve: { count: 36, opacity: 0.8 },
};

type Props = { scene: Scene; seed: number };

/** One page's scenery. `seed` is the design's per-page number, so every page has its own hills. */
export function Background({ scene, seed }: Props) {
  // Many pages share one HTML document, so every id is unique per page.
  const id = `christmas${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const url = (name: string) => `url(#${id}-${name})`;
  const fall = SNOWFALL[scene];

  return (
    <svg
      className={styles.background}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      data-scene={scene}
      aria-hidden
    >
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          {SKIES[scene].map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
        {scene === 'eve' && (
          <radialGradient id={`${id}-glare`}>
            <stop offset="0" stopColor="#fff" stopOpacity=".85" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        )}
        {scene === 'hearth' && (
          <radialGradient id={`${id}-fire`}>
            <stop offset="0" stopColor="#FFC857" stopOpacity=".55" />
            <stop offset="1" stopColor="#FFC857" stopOpacity="0" />
          </radialGradient>
        )}
        <pattern id={`${id}-paper`} patternUnits="userSpaceOnUse" width={PAPER_TILE} height={PAPER_TILE}>
          <image href={PAPER} width={PAPER_TILE} height={PAPER_TILE} preserveAspectRatio="none" />
        </pattern>
      </defs>

      <rect width={WIDTH} height={HEIGHT} fill={url('sky')} />
      {scene === 'hearth' && <Wallpaper />}
      <rect width={WIDTH} height={HEIGHT} fill={url('paper')} opacity={GRAIN[scene]} />

      {scene === 'pine' && (
        <>
          <Stars count={30} seed={seed} maxY={320} color="#FFF3C4" />
          <Lights y={16} sag={12} seed={seed} spans={3} garland />
          <Range base={545} height={110} seed={seed} fill="#2C7656" snow />
          <path d={drift(592, 28, 'bottom')} fill="#DDEFE6" />
          {pinePines(seed).map((pine) => (
            <SnowPine key={pine.x} {...pine} />
          ))}
          <XmasTree x={338} y={618} scale={1.15} seed={seed} />
          <path d={drift(624, 18, 'bottom')} fill="#fff" />
          <Flake x={52} y={240} scale={1} opacity={0.7} />
          <Flake x={345} y={300} scale={1.1} opacity={0.7} />
        </>
      )}

      {scene === 'market' && (
        <>
          <Stars count={50} seed={seed} maxY={360} />
          <Lights y={18} sag={16} seed={seed} spans={3} />
          <Range base={560} height={90} seed={seed} fill="#2B3D72" snow />
          <Stall x={45} y={606} scale={1.15} roof="#C8323C" />
          <Stall x={145} y={610} scale={1.05} roof="#1F6B4A" />
          <Stall x={245} y={604} scale={1.15} roof="#C8323C" />
          <Stall x={348} y={610} scale={1.05} roof="#1F6B4A" />
          <path d={drift(612, 20, 'bottom')} fill="#E9F3FA" />
        </>
      )}

      {scene === 'hearth' && (
        <>
          <Lights y={20} sag={18} seed={seed} spans={2} garland />
          <Fireplace glow={url('fire')} />
          <rect y="590" width={WIDTH} height="60" fill="#3E2016" />
          <XmasTree x={52} y={612} scale={1.25} seed={seed} />
        </>
      )}

      {scene === 'eve' && (
        <>
          <Stars count={90} seed={seed} maxY={430} />
          <BigStar x={322} y={180} scale={0.75} glare={url('glare')} />
          <Range base={570} height={100} seed={seed} fill="#26365E" snow />
          <House x={40} y={612} scale={1.15} wall="#26365E" />
          <Church x={150} y={620} scale={0.8} />
          <House x={255} y={614} scale={1} wall="#2E3F6E" />
          <House x={345} y={610} scale={1.2} wall="#22325A" />
          <path d={drift(618, 18, 'bottom')} fill="#E9F3FA" />
        </>
      )}

      {/* Falls only in the Quest player, by transform, never with reduced motion (christmas.module.css). */}
      {fall && (
        <g className={styles.fall} data-snowfall>
          {snowfall(fall.count, seed, fall.opacity).map((flake, index) => (
            <circle
              key={index}
              cx={flake.x}
              cy={flake.y}
              r={flake.radius}
              fill="#fff"
              opacity={flake.opacity}
            />
          ))}
        </g>
      )}
    </svg>
  );
}

/** Faint cream stripes on the fireside wall. */
function Wallpaper() {
  return (
    <>
      {Array.from({ length: 16 }, (_, index) => (
        <rect key={index} x={index * 26} width="11" height={HEIGHT} fill="#fff" opacity=".04" />
      ))}
    </>
  );
}

/**
 * Fairy lights on a sagging wire, optionally wound into a pine garland. Each bulb twinkles on its
 * own delay, in the player only and never with reduced motion (christmas.module.css).
 */
function Lights({
  y,
  sag,
  seed,
  spans,
  garland = false,
}: {
  y: number;
  sag: number;
  seed: number;
  spans: number;
  garland?: boolean;
}) {
  const { wire, bulbs } = fairyLights(y, sag, seed, spans);
  return (
    <g data-lights>
      {garland && (
        <>
          <path d={wire} stroke="#1F6B4A" strokeWidth="11" fill="none" strokeLinecap="round" />
          <path d={wire} stroke="#2E8A5F" strokeWidth="4" strokeDasharray="2 5" fill="none" />
        </>
      )}
      <path d={wire} stroke="#20301f" strokeWidth="1.4" fill="none" opacity=".85" />
      {bulbs.map((bulb, index) => (
        <g key={index}>
          <rect x={bulb.x - 2} y={bulb.y - 1} width="4" height="3.4" fill="#2a3a2a" />
          <g className={styles.twinkle} style={{ animationDelay: `${bulb.delay}s` } as CSSProperties}>
            <circle cx={bulb.x} cy={bulb.y + 6} r="10" fill={bulb.color} opacity=".22" />
            <ellipse cx={bulb.x} cy={bulb.y + 6} rx="3.3" ry="4.6" fill={bulb.color} />
          </g>
        </g>
      ))}
    </g>
  );
}

function Stars({
  count,
  seed,
  maxY,
  color = '#fff',
}: {
  count: number;
  seed: number;
  maxY: number;
  color?: string;
}) {
  return (
    <>
      {stars(count, seed, maxY).map((star, index) => (
        <circle key={index} cx={star.x} cy={star.y} r={star.radius} fill={color} opacity={star.opacity} />
      ))}
    </>
  );
}

/** The design's flake(): three crossed arms. */
function Flake({ x, y, scale, opacity = 1 }: { x: number; y: number; scale: number; opacity?: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      stroke="#fff"
      strokeWidth="3"
      strokeLinecap="round"
      fill="none"
      opacity={opacity}
    >
      {FLAKE_ARMS.map((angle) => (
        <path key={angle} d="M0 -14V14" transform={`rotate(${angle})`} />
      ))}
    </g>
  );
}

function SnowPine({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d={PINE_TREE} fill="#174A38" />
      <path d={PINE_SNOW} fill="#fff" opacity=".9" />
      <rect x="-3" y="8" width="6" height="8" fill="#6b4a2b" />
    </g>
  );
}

/** The decorated tree: baubles, gold garlands and a star on top, with a warm glow behind. */
function XmasTree({ x, y, scale, seed }: { x: number; y: number; scale: number; seed: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cy="-40" r="56" fill="#FFC857" opacity=".1" />
      <rect x="-4" y="0" width="8" height="10" fill="#6b4a2b" />
      <path d={XMAS_TREE} fill="#1F6B4A" />
      <path d={XMAS_GARLAND} stroke="#E9B949" strokeWidth="2" fill="none" />
      {treeBaubles(seed).map((bauble, index) => (
        <circle key={index} cx={bauble.x} cy={bauble.y} r="3.2" fill={bauble.color} />
      ))}
      <path d={TREE_STAR} fill="#FFD45E" />
    </g>
  );
}

/** A Christmas-market stall: glowing counter, striped roof edge, a row of treats. */
function Stall({ x, y, scale, roof }: { x: number; y: number; scale: number; roof: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cx="0" cy="-22" r="40" fill="#FFC857" opacity=".14" />
      <rect x="-30" y="-40" width="60" height="40" fill="#7B4A2B" />
      <rect x="-24" y="-32" width="48" height="18" fill="#FFC857" />
      <g fill="#5A2E1E">
        {[-14, -4, 6, 16].map((cx) => (
          <circle key={cx} cx={cx} cy="-22" r="3" />
        ))}
      </g>
      <path d="M-36 -40L0 -64L36 -40z" fill={roof} />
      <path d="M-38 -39H38" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <rect x="-28" y="-12" width="56" height="4" fill="#5a3620" />
    </g>
  );
}

function House({ x, y, scale, wall }: { x: number; y: number; scale: number; wall: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect x="-20" y="-28" width="40" height="28" fill={wall} />
      <path d="M-25 -26L0 -46L25 -26z" fill="#E9F3FA" />
      <rect x="-12" y="-20" width="9" height="9" fill="#FFC857" />
      <rect x="4" y="-20" width="9" height="9" fill="#FFC857" />
    </g>
  );
}

/** The village church: snowy roofs, a lit door and window, a gold cross on the spire. */
function Church({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cx="0" cy="-30" r="36" fill="#FFC857" opacity=".12" />
      <rect x="-26" y="-50" width="52" height="50" fill="#1A2747" />
      <path d="M-32 -48L0 -74L32 -48z" fill="#E9F3FA" />
      <rect x="-10" y="-110" width="20" height="62" fill="#1A2747" />
      <path d="M-14 -108L0 -140L14 -108z" fill="#E9F3FA" />
      <path d="M0 -154v15M-5 -148h10" stroke="#FFD45E" strokeWidth="2.5" />
      <path d="M-6 -30a6 6 0 0 1 12 0v22h-12z" fill="#FFC857" />
      <rect x="-4" y="-96" width="8" height="12" rx="4" fill="#FFC857" />
    </g>
  );
}

/** The Christmas Eve star: a soft glare behind a long four-point star and a smaller one across it. */
function BigStar({ x, y, scale, glare }: { x: number; y: number; scale: number; glare: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={Math.round(70 * scale)} fill={glare} opacity=".55" />
      <path transform={`scale(${scale})`} d="M0 -40L6 -6L40 0L6 6L0 40L-6 6L-40 0L-6 -6z" fill="#FFF3C4" />
      <path
        transform={`scale(${Math.round(scale * 60) / 100}) rotate(45)`}
        d="M0 -30L5 -5L30 0L5 5L0 30L-5 5L-30 0L-5 -5z"
        fill="#FFF3C4"
        opacity=".8"
      />
    </g>
  );
}

const STOCKING = 'M0 0h16v30q0 8 8 8h6q7 0 7 7v5h-22q-15 0-15-15z';

/** The brick fireplace with its fire and three stockings on the mantel. */
function Fireplace({ glow }: { glow: string }) {
  const stockings = [
    { x: -118, color: '#C8323C' },
    { x: -22, color: '#1F6B4A' },
    { x: 82, color: '#C8323C' },
  ];
  return (
    <g transform="translate(195 572)">
      <rect x="-120" y="-120" width="240" height="140" fill="#8A3B2E" />
      {Array.from({ length: 6 }, (_, index) => (
        <path key={index} d={`M-120 ${-100 + index * 20}H120`} stroke="#6A2A20" strokeWidth="2" />
      ))}
      <rect x="-136" y="-134" width="272" height="18" rx="3" fill="#5A2E1E" />
      <path d="M-70 20V-66Q0 -104 70 -66V20z" fill="#1d0f0a" />
      <circle cx="0" cy="-12" r="76" fill={glow} />
      <path
        d="M-30 10Q-36 -26 -12 -48Q-14 -24 0 -30Q-6 -60 18 -76Q12 -40 30 -30Q40 -10 30 10z"
        fill="#FF9F43"
      />
      <path d="M-16 10Q-18 -12 -4 -24Q0 -10 10 -14Q18 0 14 10z" fill="#FFD45E" />
      <rect x="-50" y="8" width="100" height="10" rx="4" fill="#5a3620" />
      {stockings.map((stocking) => (
        <g key={stocking.x} transform={`translate(${stocking.x} -116)`}>
          <path d={STOCKING} fill={stocking.color} />
          <rect x="-2" y="-2" width="20" height="9" rx="3" fill="#fff" />
        </g>
      ))}
    </g>
  );
}

function Range({
  base,
  height,
  seed,
  fill,
  snow = false,
}: {
  base: number;
  height: number;
  seed: number;
  fill: string;
  snow?: boolean;
}) {
  const { area, snowCaps } = ridge(base, height, seed, snow);
  return (
    <>
      <path d={area} fill={fill} />
      {snowCaps.map((cap) => (
        <path key={cap} d={cap} fill="#fff" opacity=".85" />
      ))}
    </>
  );
}
