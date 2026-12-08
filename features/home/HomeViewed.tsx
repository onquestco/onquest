'use client';

import { useEffect, useRef } from 'react';
import { track } from '@/lib/analytics/client';
import type { EventProps } from '@/lib/analytics/taxonomy';

/** home_viewed, once per visit to Home, with the counts HomeView worked out on the server. */
export function HomeViewed({ properties }: { properties: EventProps<'home_viewed'> }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track('home_viewed', properties);
  }, [properties]);
  return null;
}
