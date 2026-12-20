import type { CSSProperties, ReactNode } from 'react';
import type { TripData } from '@/lib/trip/types';
import type { Theme } from '../types';
import { toQuestPages, type QuestPage } from './pages';
import styles from './scrapbook.module.css';

// Instagram images (spec B §3.7): one story (1080 × 1920) and a carousel (1080 × 1440 each). Each
// image is the Quest's own page (the same cover and photo pages people see on onquest.in, so
// nothing is lost in export, Swati 21 Nov), filling the whole image edge to edge with the OnQuest
// icon in the top right corner; no paper border and no printed link (Swati 20 Dec). Pure: the
// export screen renders these off-screen and saves each as a JPEG.

export const STORY_SIZE = { width: 1080, height: 1920 };
export const CAROUSEL_SIZE = { width: 1080, height: 1440 };
const MAX_CAROUSEL_SLIDES = 20; // Instagram's limit
// Carousel slides are 3:4, the tallest photo Instagram keeps uncropped when posted from the app (and
// its grid's shape), so the 9:14 page fills them with the least background added at the sides.

// Where the 9:14 page sits, by its top edge and height; it is centred across, and the page's own
// background fills the rest of the image. Story: inside Instagram's safe area, clear of its top bar
// (name, close button) and its reply bar, and the same size as before, so text isn't any bigger.
// Carousel: full height.
const STORY_PAGE = { top: 240, height: 1420 };
const CAROUSEL_PAGE = { top: 0, height: CAROUSEL_SIZE.height };

// The icon: small, in the top right corner beside the page, so it never covers the page's own
// stamps and stickers; an orange tile with a white pin reads on light and dark backgrounds alike.
const ICON_SIZE = 60;
const STORY_ICON = { top: STORY_PAGE.top, right: 24 };
const CAROUSEL_ICON = { top: 24, right: 24 };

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

/** The OnQuest app icon (public/brand), so a picture on Instagram still says where it's from. */
function OnQuestIcon({ position }: { position: { top: number; right: number } }) {
  return (
    <img
      src="/brand/onquest-app-icon.svg"
      alt="OnQuest"
      width={ICON_SIZE}
      height={ICON_SIZE}
      data-onquest-icon
      style={{
        position: 'absolute',
        ...position,
        borderRadius: Math.round(ICON_SIZE * 0.24),
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.28)',
      }}
    />
  );
}

function Frame({
  look,
  size,
  page,
  icon,
  children,
}: {
  look: FrameLook;
  size: { width: number; height: number };
  page: { top: number; height: number };
  icon: { top: number; right: number };
  children: ReactNode;
}) {
  // The page keeps its 9:14 shape: stretching or squeezing it moves photos over titles or leaves
  // gaps. Its background reaches the image's edges from a second copy of the page with everything
  // but the background hidden, so there is no border around it. When the page is full height (the
  // carousel), it keeps its own background, which lines up exactly with its photos and stickers, and
  // the copy only shows in the thin strips at the sides; in the story the copy is the whole
  // background, since the page's own would end in a visible edge above and below it.
  const pageWidth = Math.round((page.height * 9) / 14);
  const fullHeight = page.top === 0 && page.height === size.height;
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
        className={fullHeight ? styles.exportFit : `${styles.exportFit} ${styles.exportOverBackdrop}`}
        style={{
          position: 'absolute',
          top: page.top,
          height: page.height,
          left: (size.width - pageWidth) / 2,
          width: pageWidth,
        }}
      >
        {children}
      </div>
      <OnQuestIcon position={icon} />
    </div>
  );
}

/** The Instagram story: the Quest's cover page. */
export function StoryFrame({ trip, look }: { trip: TripData; look: FrameLook }) {
  return (
    <Frame look={look} size={STORY_SIZE} page={STORY_PAGE} icon={STORY_ICON}>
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
      icon={CAROUSEL_ICON}
    >
      {page.kind === 'photos' ? (
        <look.Page trip={trip} page={page} pageNumber={pageNumber} />
      ) : (
        <look.Cover trip={trip} />
      )}
    </Frame>
  ));
}
