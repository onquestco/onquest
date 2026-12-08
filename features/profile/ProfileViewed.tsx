'use client';

import { useEffect, useRef } from 'react';
import { track } from '@/lib/analytics/client';
import { takeSrc } from '@/lib/analytics/src';
import { profileSourceFor, profileViewedProperties } from './profileEvents';
import { useViewer } from './ProfileViewerContext';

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

type Props = { profileKey: string; publicQuestCount: number; blogCount: number };

/** profile_viewed once per page view, as soon as the page knows who is looking. */
export function ProfileViewed({ profileKey, publicQuestCount, blogCount }: Props) {
  const viewer = useViewer();
  const source = useRef<{ value: number | undefined } | null>(null);
  const sent = useRef(false);

  // On mount, before the viewer answers: the link's ?src= is read (and removed) now.
  useEffect(() => {
    source.current ??= { value: profileSourceFor(takeSrc(), isLanding()) };
  }, []);

  useEffect(() => {
    if (!viewer || sent.current) return;
    sent.current = true;
    source.current ??= { value: profileSourceFor(takeSrc(), isLanding()) };
    track(
      'profile_viewed',
      profileViewedProperties({
        profileKey,
        isSelf: viewer.isSelf,
        follows: viewer.following,
        source: source.current.value,
        publicQuestCount,
        blogCount,
      }),
    );
  }, [viewer, profileKey, publicQuestCount, blogCount]);
  return null;
}
