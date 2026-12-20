// Shapes for the Christmas backgrounds, ported from the design's helpers (rng, ridge, stars, flake,
// snowfall, snowPine, drift, lights, xTree) in docs/reference/templates/christmas.html. Everything is
// in the design's 390 × 650 box. Pure and seeded by the page, so a page always draws the same
// scenery (no Math.random()).

export const WIDTH = 390;
export const HEIGHT = 650;

const round = (value: number) => Math.round(value * 10) / 10;
const round2 = (value: number) => Math.round(value * 100) / 100;

/** The design's rng(): a small seeded generator, kept as is so the scenery matches the design. */
export function designRandom(start: number): () => number {
  let state = start;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

export type Ridge = { area: string; snowCaps: string[] };

/** A range of peaks across the page, with snow on the high peaks when asked. */
export function ridge(base: number, height: number, seed: number, snow: boolean): Ridge {
  const random = designRandom(seed * 97 + 13);
  const points = Array.from({ length: 10 }, (_, index) => {
    const x = round(-10 + (410 * index) / 9);
    const peak = index % 2 === 1;
    const y = round(base - height * (peak ? 0.55 + 0.45 * random() : 0.1 + 0.2 * random()));
    return { x, y, peak };
  });
  const path = points.map(({ x, y }) => `${x} ${y}`).join(' L');
  const snowCaps = snow
    ? points
        .filter(({ y, peak }) => peak && y < base - height * 0.7)
        .map(
          ({ x, y }) =>
            `M${x} ${y}L${round(x - 10)} ${round(y + 17)}L${round(x - 3)} ${round(y + 13)}` +
            `L${x} ${round(y + 21)}L${round(x + 4)} ${round(y + 13)}L${round(x + 10)} ${round(y + 17)}Z`,
        )
    : [];
  return { area: `M-10 ${HEIGHT} L${path} L400 ${HEIGHT}Z`, snowCaps };
}

export type Dot = { x: number; y: number; radius: number; opacity: number };

/** Stars above `maxY`: bigger stars are brighter. */
export function stars(count: number, seed: number, maxY: number): Dot[] {
  const random = designRandom(seed * 7 + 1);
  return Array.from({ length: count }, () => {
    const x = Math.round(random() * WIDTH);
    const y = Math.round(random() * maxY);
    const size = random();
    return { x, y, radius: round(0.6 + size * 1.3), opacity: round2(0.4 + size * 0.6) };
  });
}

/** The design's snowfall(): small white dots all over the page, at `opacity` or fainter. */
export function snowfall(count: number, seed: number, opacity: number): Dot[] {
  const random = designRandom(seed * 5 + 9);
  return Array.from({ length: count }, () => {
    const x = Math.round(random() * WIDTH);
    const y = Math.round(random() * 640);
    const radius = round(1.2 + random() * 2.4);
    return { x, y, radius, opacity: round2(opacity * (0.4 + random() * 0.6)) };
  });
}

/** A wavy snow drift hanging from the top edge, or piled up from the bottom edge. */
export function drift(y: number, amplitude: number, edge: 'top' | 'bottom'): string {
  return edge === 'top'
    ? `M-10 -10H400V${y}Q300 ${y + amplitude} 200 ${y}T-10 ${y}Z`
    : `M-10 660H400V${y}Q300 ${y - amplitude} 200 ${y}T-10 ${y}Z`;
}

/** The snowy pine: a dark tree with white snow on each tier and a brown trunk. */
export const PINE_TREE = 'M0 -60L18 -34H8L22 -14H10L26 8H-26L-10 -14H-22L-8 -34H-18z';
export const PINE_SNOW =
  'M0 -60L9 -46L0 -42L-9 -46zM-8 -34L8 -34L12 -26L-12 -26zM-10 -14L10 -14L14 -6L-14 -6z';

/** Angles of a snowflake's three arms. */
export const FLAKE_ARMS = [0, 60, 120];

/** The fairy-light bulb colours, used in turn along the wire. */
export const BULB_COLORS = ['#FF5A5F', '#FFD45E', '#5BD38A', '#6EC1FF', '#FF9F43'];

export type Bulb = { x: number; y: number; color: string; delay: number };
export type FairyLights = { wire: string; bulbs: Bulb[] };

/**
 * The design's lights(): a wire sagging across the page in `spans` loops from the top edge, with
 * seven bulbs on each loop. `delay` staggers each bulb's twinkle (seconds).
 */
export function fairyLights(y: number, sag: number, seed: number, spans: number): FairyLights {
  const random = designRandom(seed * 11 + 3);
  const width = 410 / spans;
  const wire: string[] = [];
  const bulbs: Bulb[] = [];
  for (let span = 0; span < spans; span++) {
    const x0 = -10 + span * width;
    const x1 = x0 + width;
    const controlX = (x0 + x1) / 2;
    const controlY = y + sag * 2;
    wire.push(`M${round(x0)} ${y}Q${round(controlX)} ${controlY} ${round(x1)} ${y}`);
    for (let k = 1; k < 8; k++) {
      const t = k / 8;
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * controlX + t * t * x1;
      const bulbY = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * controlY + t * t * y;
      const color = BULB_COLORS[bulbs.length % BULB_COLORS.length] ?? '#FFD45E';
      bulbs.push({ x: round(x), y: round(bulbY), color, delay: round2(random() * 2.4) });
    }
  }
  return { wire: wire.join(''), bulbs };
}

export type Bauble = { x: number; y: number; color: string };

const BAUBLE_COLORS = ['#C8323C', '#E9B949', '#fff', '#6EC1FF'];

/** The design's xTree() baubles: ten, spread inside the tree's outline from top to bottom. */
export function treeBaubles(seed: number): Bauble[] {
  const random = designRandom(seed * 13 + 5);
  return Array.from({ length: 10 }, (_, index) => {
    const y = -72 + index * 7 + random() * 4;
    const halfWidth = ((34 * (y + 84)) / 84) * 0.72;
    const x = (random() * 2 - 1) * halfWidth;
    return { x: round(x), y: round(y), color: BAUBLE_COLORS[index % BAUBLE_COLORS.length] ?? '#fff' };
  });
}

/** The decorated tree's outline and its gold garlands, centred on its trunk. */
export const XMAS_TREE = 'M0 -84L20 -56H10L28 -30H14L34 0H-34L-14 -30H-28L-10 -56H-20z';
export const XMAS_GARLAND = 'M-14 -62Q0 -55 14 -64M-22 -40Q0 -30 22 -44M-28 -14Q0 -2 30 -18';
/** A five-pointed star, as on the tree top and the star sticker. */
export const TREE_STAR = 'M0 -98l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z';

export type Pine = { x: number; y: number; scale: number };

/** The pine page's four snowy pines along the bottom, a little uneven (the design's bg('pine')). */
export function pinePines(seed: number): Pine[] {
  const random = designRandom(seed * 3 + 1);
  return [28, 92, 170, 250].map((x) => ({
    x,
    y: round(606 + random() * 12),
    scale: round2(1.05 + random() * 0.4),
  }));
}
