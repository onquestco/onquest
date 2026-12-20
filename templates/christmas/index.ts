import type { Template } from '../types';
import { CarouselFrames, StoryFrame } from './exportFrames';
import { theme } from './theme';
import { TripPage } from './TripPage';

const christmas = {
  id: 'christmas',
  name: 'Christmas',
  status: 'live',
  defaults: { title: 'Merry & Bright', closingHeadline: 'See you next Christmas.' },
  theme,
  TripPage,
  StoryFrame,
  CarouselFrames,
} satisfies Template;

export default christmas;
