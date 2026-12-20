import { serializeJsonLd } from '@/features/trip-page/jsonLd';
import type { QuestCard } from '@/lib/trip/cards';
import { HomeView } from './HomeView';
import { LANDING_INTRO, landingJsonLd } from './landing';

/**
 * onquest.in/ signed out: exactly the signed-out Home screen, plus a short intro for crawlers and
 * screen readers (visually hidden, so phones look the same as /home) and the site's JSON-LD.
 */
export function LandingView({ suggested }: { suggested: QuestCard[] }) {
  return (
    <>
      <p className="sr-only">{LANDING_INTRO}</p>
      <HomeView signedIn={false} name={null} yourQuests={[]} feed={null} suggested={suggested} followingCount={0} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(landingJsonLd()) }} />
    </>
  );
}
