import { Caveat, Mountains_of_Christmas, Nunito } from 'next/font/google';
import styles from './christmas.module.css';

// next/font downloads these at build time and serves them from our own domain, so pages and
// Instagram exports never call Google Fonts at runtime. The design uses three families: Mountains of
// Christmas for its titles, kickers and stamps (--font-script), Caveat for captions and Nunito for
// the rest. The two variables it doesn't use (--font-type, --font-serif) point at Nunito in
// christmas.module.css, as in Winter, so shared pieces that ask for them need no extra download.

const display = Mountains_of_Christmas({
  weight: '700',
  subsets: ['latin'],
  variable: '--font-script',
  display: 'swap',
});
const hand = Caveat({ weight: ['500', '700'], subsets: ['latin'], variable: '--font-hand', display: 'swap' });
const sans = Nunito({
  weight: ['400', '700', '800'],
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

export const christmasFontClassName = [
  display.variable,
  hand.variable,
  sans.variable,
  styles.fontAliases,
].join(' ');
