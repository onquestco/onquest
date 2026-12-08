'use client';

import { useEffect, useRef } from 'react';
import { track } from '@/lib/analytics/client';
import { takeSrc } from '@/lib/analytics/src';
import { guideSourceFor, guideViewedProperties } from './guideEvents';

// The first page in a document can be the one the browser opened; later ones came through the
// app. Module state on purpose: it lives exactly as long as the document (as in useQuestViewed).
let landingTaken = false;

function isLanding(): boolean {
  if (landingTaken) return false;
  landingTaken = true;
  const [navigation] = performance.getEntriesByType('navigation');
  if (!navigation) return false;
  try {
    return new URL(navigation.name).pathname === window.location.pathname;
  } catch {
    return false;
  }
}

/** guide_viewed, once per page view; reads (and removes) the link's ?src=. */
export function GuideViewed({ slug }: { slug: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track('guide_viewed', guideViewedProperties(slug, guideSourceFor(takeSrc(), isLanding())));
  }, [slug]);
  return null;
}
