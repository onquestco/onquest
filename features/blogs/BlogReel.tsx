'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/design-system/components/Button';
import { PlayIcon } from '@/design-system/components/icons';
import type { InstagramReel } from '@/lib/blog/instagram';

// A reel in a blog (decision 0008). Nothing is asked of Instagram until the reader taps play: its
// player sets Instagram's own cookies, and a blog can hold a dozen of them. The link is in the
// HTML from the start, so it works without JavaScript and when a reel has been taken down.

export function BlogReel({ reel }: { reel: InstagramReel }) {
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLIFrameElement>(null);
  // The button is gone once it's tapped: keep a keyboard or screen reader user in place.
  useEffect(() => {
    if (playing) player.current?.focus();
  }, [playing]);

  return (
    <figure className="m-0 flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
      {playing ? (
        // Its own origin, so allow-same-origin gives it Instagram's storage, not ours.
        <iframe
          ref={player}
          src={reel.embedUrl}
          title={`${reel.label} (Instagram)`}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          allow="encrypted-media; fullscreen; picture-in-picture"
          className="aspect-9/16 w-full border-0"
        />
      ) : (
        <div className="flex flex-col items-center gap-2 bg-brand-wash px-4 py-6 text-center">
          <Button variant="secondary" aria-label={`Play: ${reel.label}`} onClick={() => setPlaying(true)}>
            <PlayIcon size={20} />
            Play reel
          </Button>
          <span className="text-caption text-ink-muted">
            Plays from Instagram, which sets its own cookies
          </span>
        </div>
      )}
      <figcaption className="px-4 py-3 text-label font-normal">
        <a
          href={reel.href}
          target="_blank"
          rel="nofollow ugc noopener"
          className="break-words text-brand-strong underline"
        >
          {reel.label} on Instagram
        </a>
      </figcaption>
    </figure>
  );
}
