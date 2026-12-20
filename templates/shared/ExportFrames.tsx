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

// The icon: small and tucked into the corner, clear of the stamps and stickers pages put near it; an
// orange tile with a white pin reads on light and dark pages alike. In a story it sits just below
// Instagram's own top bar (name, close button), which would cover it.
const ICON_SIZE = 60;
const STORY_ICON = { top: 200, right: 24 };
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
  icon,
  children,
}: {
  look: FrameLook;
  size: { width: number; height: number };
  icon: { top: number; right: number };
  children: ReactNode;
}) {
  // The page is 9:14. A taller frame (the 9:16 story) stretches it: its layout is in % and cqw, so it
  // just gets a little more room. A wider frame (the 3:4 slide) can't squeeze it without photos
  // covering the titles, so the page keeps its shape in the middle and only its background
  // stretches out to the edges, from a second copy of the page with everything else hidden.
  const pageWidth = Math.min(size.width, Math.round((size.height * 9) / 14));
  const widerThanPage = pageWidth < size.width;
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
      {widerThanPage && (
        <div
          className={`${styles.exportFit} ${styles.exportBackdrop}`}
          style={{ position: 'absolute', inset: 0 }}
          aria-hidden
          data-export-backdrop
        >
          {children}
        </div>
      )}
      <div
        className={`${styles.exportFit} ${widerThanPage ? styles.exportOverBackdrop : ''}`}
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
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
    <Frame look={look} size={STORY_SIZE} icon={STORY_ICON}>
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
