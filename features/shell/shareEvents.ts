import { CONTENT_TYPE_CODE, SHARE_CHANNEL_CODE, SHARE_SOURCE_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';

// share_click (analytics v2, docs/analytics/v2/events.csv): sent when a share button is tapped,
// whether or not the person then finishes sharing. Keys and codes only, never the link or title.

export type ShareTarget = {
  contentType: keyof typeof CONTENT_TYPE_CODE;
  /** A Quest or blog key, a guide's slug, or a profile's user key. */
  contentId: string;
  /** Sharing your own Quest, blog or profile. */
  isOwner: boolean;
};

export type ShareChannel = keyof typeof SHARE_CHANNEL_CODE;
export type ShareSource = keyof typeof SHARE_SOURCE_CODE;

export function shareClickProperties(
  target: ShareTarget,
  channel: ShareChannel,
  source: ShareSource,
): EventProps<'share_click'> {
  return {
    content_type: CONTENT_TYPE_CODE[target.contentType],
    content_id: target.contentId,
    channel: SHARE_CHANNEL_CODE[channel],
    source: SHARE_SOURCE_CODE[source],
    is_owner_flg: target.isOwner,
  };
}

/** The share buttons that open the phone's share sheet copy the link where there isn't one. */
export function nativeOrCopy(hasShareSheet: boolean): ShareChannel {
  return hasShareSheet ? 'native' : 'copy_link';
}

const GUIDE_PATH = /^\/guides\/([a-z0-9_-]{1,64})$/;

/** The guide page's top bar passes no target: a guide's path is /guides/<slug>, its id. */
export function guideShareTarget(path: string): ShareTarget | undefined {
  const slug = GUIDE_PATH.exec(path)?.[1];
  return slug ? { contentType: 'guide', contentId: slug, isOwner: false } : undefined;
}
