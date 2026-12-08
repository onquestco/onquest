'use client';

import { useState } from 'react';
import { ShareIcon } from '@/design-system/components/icons';
import { track } from '@/lib/analytics/client';
import { guideShareTarget, nativeOrCopy, shareClickProperties, type ShareSource, type ShareTarget } from './shareEvents';

type Props = {
  title: string;
  path: string;
  /** What share_click counts. Without it, a guide's path names the guide; anything else isn't counted. */
  target?: ShareTarget;
  /** share_click's source: a blog or guide page's top bar unless said otherwise. */
  source?: ShareSource;
};

/** The round share icon in a top bar: the phone's share sheet, else copies the link. */
export function ShareLinkButton({ title, path, target, source = 'top_bar' }: Props) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}${path}`;
    const counted = target ?? guideShareTarget(path);
    if (counted) track('share_click', shareClickProperties(counted, nativeOrCopy(Boolean(navigator.share)), source));
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      // Closing the share sheet throws; nothing to do.
    }
  }

  return (
    <button
      type="button"
      onClick={() => void share()}
      aria-label={copied ? 'Link copied' : 'Share'}
      className="flex size-11 items-center justify-center text-ink focus-visible:outline-2 focus-visible:outline-brand-strong"
    >
      <ShareIcon />
    </button>
  );
}
