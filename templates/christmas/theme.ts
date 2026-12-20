import type { Theme } from '../types';
import { christmasFontClassName } from './fonts';

// Pine green, cranberry and gold, from docs/reference/templates/christmas.html (:root and its
// scenes). Paper is the design's warm cream page (its body), not the pine green: the player's hint
// and page dots and the Instagram export's link are drawn in ink on paper, and dark ink on dark
// green can't be read. The pine green lives in the scenery and in `sky`, behind the cover and route.
// Sand matches the paper, cream is the near-white of the titles.
export const theme: Theme = {
  colors: {
    paper: '#F3E6D2',
    ink: '#3A1F17',
    accent: '#1E5B45',
    accent2: '#C8323C',
    sand: '#F3E6D2',
    cream: '#FFF8EC',
    sky: '#1E5B45',
  },
  // The photo pages' base colours, in the order they cycle: night market, fireside, Christmas Eve.
  dayBackgrounds: ['#13254A', '#5A1F1C', '#0B1534'],
  stickers: ['🎄', '🎁', '⭐', '🍪', '🕯️'],
  fontClassName: christmasFontClassName,
};

/** Washi tape colours, used in rotation: cream, cranberry and gold. */
export const tapes = ['rgba(255,248,236,.8)', 'rgba(200,50,60,.6)', 'rgba(233,185,73,.7)'];
