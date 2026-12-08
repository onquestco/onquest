'use client';

import Link from 'next/link';
import { Avatar } from '@/design-system/components/Avatar';
import { buttonClassName } from '@/design-system/components/Button';
import { HeartIcon } from '@/design-system/components/icons';
import { TopBar } from '@/design-system/components/TopBar';
import { track } from '@/lib/analytics/client';
import { QUEST_SOURCE_CODE } from '@/lib/analytics/codes';
import { withSrc } from '@/lib/analytics/src';
import type { NotificationItem } from '@/lib/social/schema';
import { itemOpenedProperties } from './notificationClickEvents';
import { notificationHref, notificationText, timeAgo } from './notificationText';

/** A Quest link carries quest_viewed's source (Notification); blog and profile links stay as they are. */
const itemHref = (item: NotificationItem) =>
  item.kind !== 'follow' && item.quest
    ? withSrc(notificationHref(item), QUEST_SOURCE_CODE.notification)
    : notificationHref(item);

type Props = {
  items: NotificationItem[];
  now: Date;
  /** Link to the next, older page when this one is full. */
  olderHref?: string;
};

/**
 * The bell's list (B-08): likes, comments and follows, newest first, unread ones tinted. A client
 * component only so that opening an item sends notification_click.
 */
export function NotificationsView({ items, now, olderHref }: Props) {
  // Unread as the page loaded (MarkSeen marks them seen right after).
  const unread = items.filter((item) => item.unread).length;
  return (
    <main className="mx-auto flex max-w-lg flex-col">
      <TopBar title="Notifications" fallback="/home" />
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
          <h2 className="text-lead font-semibold text-ink">Nothing yet</h2>
          <p className="text-body text-ink-muted">
            When friends like, comment or follow you, you&apos;ll see it here.
          </p>
        </div>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.key}>
              <Link
                href={itemHref(item)}
                onClick={() => track('notification_click', itemOpenedProperties(item, unread, new Date()))}
                className={`flex min-h-16 items-start gap-3 border-b border-line px-4 py-3 ${item.unread ? 'bg-brand-wash' : 'bg-surface'}`}
              >
                {item.kind === 'like' || !item.actor ? (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-brand-tint text-brand-strong">
                    <HeartIcon size={20} filled />
                  </span>
                ) : (
                  <Avatar name={item.actor.name} src={item.actor.avatarUrl} size={40} />
                )}
                <span className="flex flex-1 flex-col gap-1">
                  <span className="text-body text-ink">{notificationText(item)}</span>
                  <span className="text-caption text-ink-muted">{timeAgo(item.savedAt, now)}</span>
                </span>
                {item.unread && (
                  <span className="mt-2 size-2 shrink-0 rounded-pill bg-brand-strong">
                    <span className="sr-only">Unread</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {olderHref && (
        <Link href={olderHref} className={`${buttonClassName({ variant: 'quiet', block: true })} my-4`}>
          Show older
        </Link>
      )}
    </main>
  );
}
