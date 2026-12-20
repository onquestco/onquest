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
// Carousel slides are 3:4, the tallest post Instagram takes (and its grid's shape): at 4:5 the 9:14
// page squeezes so much that photos cover the titles.

// The icon: small and tucked into the corner, clear of the stamps and stickers pages put near it; an
// orange tile with a white pin reads on light and dark pages alike. In a story it sits just below
// Instagram's own top bar (name, close button), which would cover it.
const ICON_SIZE = 60;
const STORY_ICON = { top: 200, right: 28 };
const CAROUSEL_ICON = { top: 28, right: 28 };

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
      {/* The page fills the image: the stage takes the frame's shape (exportFit in the CSS). */}
      <div className={styles.exportFit} style={{ position: 'absolute', inset: 0 }}>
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
