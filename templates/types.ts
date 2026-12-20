import type { ReactNode } from 'react';
import type { TripData } from '@/lib/trip/types';

/** Colours every template provides. Exposed to CSS as --paper, --ink, --accent, … */
export type ThemeColors = {
  paper: string; // page background
  ink: string; // main text
  accent: string; // headings, hints, links
  accent2: string; // highlights, tape, stamps
  sand: string;
  cream: string;
  sky: string;
};

export type Theme = {
  colors: ThemeColors;
  /** Background per day card, cycled: dayBackgrounds[i % length]. */
  dayBackgrounds: string[];
  /** Emoji for a viewer sticker tray. Unused since the tray was removed (founder, 11 Nov). */
  stickers: string[];
  /**
   * next/font class names. Each template loads 5 fonts exposed as
   * --font-script, --font-type, --font-hand, --font-serif, --font-sans.
   */
  fontClassName: string;
};

export type Template = {
  id: string;
  name: string;
  /** retired = still renders existing Quests, never offered in the template picker. */
  status: 'live' | 'coming-soon' | 'retired';
  /**
   * A short label the template picker shows on this template's card, and lists the card first, while
   * it is set (e.g. a seasonal look). Remove it to end the highlight; nothing stored depends on it.
   */
  highlight?: string;
  /** Used by toTripData() when the traveler leaves these empty. */
  defaults: { title: string; closingHeadline: string };
  theme: Theme;
  /** The full interactive trip page. Pure: TripData in, markup out. */
  /** `controls` is app chrome (full screen, like) placed inside the player; templates only pass it through. */
  TripPage: (props: { trip: TripData; controls?: ReactNode }) => ReactNode;
  /** Instagram story, 1080 × 1920 px: the cover edge to edge with the OnQuest icon (spec B §3.7). */
  StoryFrame: (props: { trip: TripData }) => ReactNode;
  /** Instagram carousel: the cover, then every photo page (up to 20 slides), 1080 × 1440 px each (3:4). */
  CarouselFrames: (props: { trip: TripData }) => ReactNode[];
};
