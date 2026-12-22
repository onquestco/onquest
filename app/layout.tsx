import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { appFontClassName } from '@/design-system/fonts';
import { color } from '@/design-system/tokens';
import { SignInSheet } from '@/features/account/SignInSheet';
import { Pageviews } from '@/lib/analytics/Pageviews';
import { SessionReplay } from '@/lib/analytics/SessionReplay';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { siteVerification } from '@/lib/siteVerification';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: a home for your trips`, template: `%s` },
  description: 'Turn your trip photos into a beautiful, shareable scrapbook page and Instagram stories.',
  verification: siteVerification(),
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light',
  themeColor: color('surface'),
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={appFontClassName}>
      <body className="text-ink antialiased">
        {children}
        <SignInSheet />
        <Pageviews />
        <SessionReplay />
      </body>
    </html>
  );
}
