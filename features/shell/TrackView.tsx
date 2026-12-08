'use client';

import { useEffect, useRef } from 'react';
import { track } from '@/lib/analytics/client';
import type { BrowserEventName, EventProps } from '@/lib/analytics/taxonomy';

/**
 * A view event from a server component, once per mount (spec §6.2). The properties are worked
 * out on the server, so only they reach the browser.
 */
export function TrackView<Name extends BrowserEventName>({
  event,
  properties,
}: {
  event: Name;
  properties: EventProps<Name>;
}) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track(event, properties);
  }, [event, properties]);
  return null;
}
