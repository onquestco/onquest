'use client';

import { useEffect, useRef } from 'react';
import { looksSignedIn } from '@/features/trip-page/signedInHint';
import { track } from '@/lib/analytics/client';
import { blogUnavailableProperties } from './blogEvents';

/**
 * blog_unavailable once per view. The page is cached for everyone, so only the browser knows it
 * was seen and whether the reader looks signed in (as quest_unavailable).
 */
export function BlogUnavailableViewed({ reason }: { reason: 'private' | 'removed' }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track('blog_unavailable', blogUnavailableProperties(reason, looksSignedIn()));
  }, [reason]);
  return null;
}
