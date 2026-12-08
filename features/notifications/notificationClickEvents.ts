import {
  CONTENT_TYPE_CODE,
  NOTIFICATION_CHANNEL_CODE,
  NOTIFICATION_CLICK_ACTION_CODE,
  NOTIFICATION_KIND_CODE,
} from '@/lib/analytics/codes';
import { hoursSince } from '@/lib/analytics/elapsed';
import type { EventProps } from '@/lib/analytics/taxonomy';
import type { NotificationItem } from '@/lib/social/schema';

// notification_click (analytics v2, docs/analytics/v2/events.csv): the bell opens the
// Notifications page, or an item in it is opened. Codes, a count and an age only: never the
// actor, the title or the comment excerpt.

/** The bell, with the unread count its badge showed. Kind, content and age don't apply (§14). */
export function bellOpenedProperties(unread: number): EventProps<'notification_click'> {
  return {
    action: NOTIFICATION_CLICK_ACTION_CODE.bell_opened,
    channel: NOTIFICATION_CHANNEL_CODE.bell,
    unread_count: unread,
  } as EventProps<'notification_click'>;
}

/** What a notification is about: a follow is about the follower's profile. */
function contentType(item: NotificationItem) {
  if (item.kind === 'follow') return CONTENT_TYPE_CODE.profile;
  return item.blog ? CONTENT_TYPE_CODE.blog : CONTENT_TYPE_CODE.quest;
}

/** An item on the Notifications page; `unread` is how many on the page were unread when it loaded. */
export function itemOpenedProperties(
  item: NotificationItem,
  unread: number,
  now: Date,
): EventProps<'notification_click'> {
  return {
    action: NOTIFICATION_CLICK_ACTION_CODE.item_opened,
    kind: NOTIFICATION_KIND_CODE[item.kind],
    channel: NOTIFICATION_CHANNEL_CODE.bell,
    content_type: contentType(item),
    unread_count: unread,
    age_hours: hoursSince(item.savedAt, now),
  } as EventProps<'notification_click'>;
}
