import { CONTENT_TYPE_CODE, NOTIFICATION_CHANNEL_CODE, NOTIFICATION_KIND_CODE } from '../analytics/codes';
import type { EventProps } from '../analytics/taxonomy';
import type { EmailKind } from './links';

// notification_sent (analytics v2, docs/analytics/v2/events.csv): one per bell item, and one more
// when its email went out. Its user_id is the person notified (notifyServer.ts sends it with
// trackServer, which then attaches no device ids and no user_info). Keys and codes only.

export type NotifiedAbout =
  | { kind: Extract<EmailKind, 'like' | 'comment'>; content: 'quest' | 'blog'; contentKey: string }
  | { kind: 'follow' };

export function notificationSentProperties(
  about: NotifiedAbout,
  actorKey: string,
  channel: keyof typeof NOTIFICATION_CHANNEL_CODE,
): EventProps<'notification_sent'> {
  return {
    kind: NOTIFICATION_KIND_CODE[about.kind],
    channel: NOTIFICATION_CHANNEL_CODE[channel],
    actor_user_id: actorKey,
    // A follow is about the follower: its content is their profile (the sheet's content_id rule).
    content_type: about.kind === 'follow' ? CONTENT_TYPE_CODE.profile : CONTENT_TYPE_CODE[about.content],
    content_id: about.kind === 'follow' ? actorKey : about.contentKey,
  };
}
