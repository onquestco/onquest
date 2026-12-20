import type { CSSProperties, ReactNode } from 'react';
import type { TripData } from '@/lib/trip/types';
import type { Theme } from '../types';
import { toQuestPages, type QuestPage } from './pages';
import styles from './scrapbook.module.css';

// Instagram images (spec B §3.7): one story (1080 × 1920) and a carousel (1080 × 1440 each). Each
// image is the Quest's own page (the same cover and photo pages people see on onquest.in, so
// nothing is lost in export, Swati 21 Nov), on its own background edge to edge, with the OnQuest
// logo from the app header in the top right corner; no paper border and no printed link (Swati 20
// Dec). Pure: the export screen renders these off-screen and saves each as a JPEG.

export const STORY_SIZE = { width: 1080, height: 1920 };
export const CAROUSEL_SIZE = { width: 1080, height: 1440 };
const MAX_CAROUSEL_SLIDES = 20; // Instagram's limit
// Carousel slides are 3:4, the tallest photo Instagram keeps uncropped when posted from the app (and
// its grid's shape), so the 9:14 page fills them with the least background added at the sides.

// The logo: the app header's wordmark (the design system's on-light logo file in public/brand, drawn
// here directly because templates keep clear of the app design system) on a small white pill, so
// it reads on light and dark templates alike. It sits in its own band above the page, lined up with
// the page's right edge, so it never covers the page's own titles, stamps or stickers.
const LOGO_HEIGHT = 40;
const LOGO_FILE = { src: '/brand/onquest-logo-on-light.svg', ratio: 1310.5 / 389.75 };
const LOGO_PILL = { padX: 18, padY: 10 };
const LOGO_PILL_HEIGHT = LOGO_HEIGHT + LOGO_PILL.padY * 2;
const LOGO_GAP = 20;

// Where the 9:14 page sits, by its top edge and height; it is centred across, and the page's own
// background fills the rest of the image. Story: the logo starts at Instagram's safe line (240, clear
// of its top bar: name, close button) and the page ends where it did (1660, clear of the reply bar),
// so text is no bigger than before. Carousel: the logo near the top, the page below it.
const STORY_LOGO_TOP = 240;
const STORY_PAGE = { top: STORY_LOGO_TOP + LOGO_PILL_HEIGHT + LOGO_GAP, bottom: 1660 };
const CAROUSEL_LOGO_TOP = 22;
const CAROUSEL_PAGE = {
  top: CAROUSEL_LOGO_TOP + LOGO_PILL_HEIGHT + LOGO_GAP,
  bottom: CAROUSEL_SIZE.height - 20,
};

type PhotoPageData = Extract<QuestPage, { kind: 'photos' }>;

export type FrameLook = {
  theme: Theme;
  /** The template's cover page and photo page: the export draws exactly what the Quest shows. */
  Cover: (props: { trip: TripData }) => ReactNode;
  Page: (props: { trip: TripData; page: PhotoPageData; pageNumber: number }) => ReactNode;
};

const themeVariables = ({ colors }: Theme) =>
  ({
    '--paper': colors.paper,
    '--ink': colors.ink,
    '--accent': colors.accent,
    '--accent2': colors.accent2,
    '--sand': colors.sand,
    '--cream': colors.cream,
    '--sky': colors.sky,
  }) as CSSProperties;

/** The OnQuest wordmark from the app header, so a picture on Instagram still says where it's from. */
function OnQuestLogo({ top, right }: { top: number; right: number }) {
  return (
    <div
      data-onquest-logo
      style={{
        position: 'absolute',
        top,
        right,
        display: 'flex',
        padding: `${LOGO_PILL.padY}px ${LOGO_PILL.padX}px`,
        borderRadius: LOGO_PILL_HEIGHT / 2,
        background: '#ffffff',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.22)',
      }}
    >
      <img
        src={LOGO_FILE.src}
        alt="OnQuest"
        height={LOGO_HEIGHT}
        width={Math.round(LOGO_HEIGHT * LOGO_FILE.ratio)}
      />
    </div>
  );
}

function Frame({
  look,
  size,
  page,
  logoTop,
  children,
}: {
  look: FrameLook;
  size: { width: number; height: number };
  page: { top: number; bottom: number };
  logoTop: number;
  children: ReactNode;
}) {
  // The page keeps its 9:14 shape: stretching or squeezing it moves photos over titles or leaves
  // gaps. Its background reaches the image's edges from a second copy of the page with everything
  // but the background hidden, so there is no border around it.
  const pageHeight = page.bottom - page.top;
  const pageWidth = Math.round((pageHeight * 9) / 14);
  const pageLeft = (size.width - pageWidth) / 2;
  return (
    <div
      className={look.theme.fontClassName}
      style={{
        ...themeVariables(look.theme),
        ...size,
        position: 'relative',
        overflow: 'hidden',
        background: look.theme.colors.paper,
        color: look.theme.colors.ink,
        fontFamily: 'var(--font-sans)',
      }}
    >
      <div
        className={`${styles.exportFit} ${styles.exportBackdrop}`}
        style={{ position: 'absolute', inset: 0 }}
        aria-hidden
        data-export-backdrop
      >
        {children}
      </div>
      <div
        className={`${styles.exportFit} ${styles.exportOverBackdrop}`}
        style={{
          position: 'absolute',
          top: page.top,
          height: pageHeight,
          left: pageLeft,
          width: pageWidth,
        }}
      >
        {children}
      </div>
      <OnQuestLogo top={logoTop} right={pageLeft} />
    </div>
  );
}

/** The Instagram story: the Quest's cover page. */
export function StoryFrame({ trip, look }: { trip: TripData; look: FrameLook }) {
  return (
    <Frame look={look} size={STORY_SIZE} page={STORY_PAGE} logoTop={STORY_LOGO_TOP}>
      <look.Cover trip={trip} />
    </Frame>
  );
}

/** The carousel: the cover, then every photo page in order, up to Instagram's 20 slides. */
export function carouselFrames(trip: TripData, look: FrameLook): ReactNode[] {
  const slides = toQuestPages(trip)
    .map((page, pageNumber) => ({ page, pageNumber }))
    .filter(({ page }) => page.kind !== 'route')
    .slice(0, MAX_CAROUSEL_SLIDES);
  return slides.map(({ page, pageNumber }) => (
    <Frame
      key={page.kind === 'photos' ? `${page.dayIndex}-${page.part}` : 'cover'}
      look={look}
      size={CAROUSEL_SIZE}
      page={CAROUSEL_PAGE}
      logoTop={CAROUSEL_LOGO_TOP}
    >
      {page.kind === 'photos' ? (
        <look.Page trip={trip} page={page} pageNumber={pageNumber} />
      ) : (
        <look.Cover trip={trip} />
      )}
    </Frame>
  ));
}
