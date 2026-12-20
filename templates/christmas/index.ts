import type { Template } from '../types';
import { CarouselFrames, StoryFrame } from './exportFrames';
import { theme } from './theme';
import { TripPage } from './TripPage';

const christmas = {
  id: 'christmas',
  name: 'Christmas',
  status: 'live',
  // Swati, 20 Dec 2026: show it on the template page with an "Xmas special" highlight.
  highlight: 'Xmas special',
  defaults: { title: 'Merry & Bright', closingHeadline: 'See you next Christmas.' },
  theme,
  TripPage,
  StoryFrame,
  CarouselFrames,
} satisfies Template;

export default christmas;
