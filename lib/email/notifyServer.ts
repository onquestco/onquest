import 'server-only';
import { trackServer } from '../analytics/server';
import { absoluteUrl } from '../site';
import { createAdminSupabase } from '../supabase/admin';
import type { EmailKind } from './links';
import { notificationSentProperties, type NotifiedAbout } from './notificationEvents';
import { notifyByEmail, type NotifyDeps, type NotifyEvent } from './notify';
import { sendWithResend } from './resend';

// Wires notifyByEmail to Supabase (service role: auth.users and other people's profiles aren't
// readable otherwise) and Resend. Called inside after(), so it never slows or fails an action.
// Each is called only once a bell item has been written, so each also sends notification_sent.

const DEFAULT_DAILY_BUDGET = 70; // of Resend's free 100 a day, so sign-in links always fit
let warnedDay = '';

function serverDeps(): NotifyDeps {
  const admin = createAdminSupabase();
  const budget = Number(process.env.NOTIFY_EMAIL_DAILY_BUDGET) || DEFAULT_DAILY_BUDGET;
  return {
    async recipient(key) {
      const [{ data: auth }, { data: profile }] = await Promise.all([
        admin.auth.admin.getUserById(key),
        admin.from('profiles').select('settings').eq('key', key).maybeSingle(),
      ]);
      const email = auth?.user?.email;
      return email && profile
        ? { email, settings: (profile.settings ?? {}) as Record<string, unknown> }
        : null;
    },
    async quest(tripKey) {
      const { data } = await admin
        .from('trips')
        .select('title, slug, owner:profiles!trips_owner_key_fkey(handle)')
        .eq('key', tripKey)
        .maybeSingle();
      const owner = data?.owner as { handle: string } | { handle: string }[] | null | undefined;
      const handle = Array.isArray(owner) ? owner[0]?.handle : owner?.handle;
      return data && handle
        ? { title: data.title ?? 'your Quest', url: absoluteUrl(`/@${handle}/${data.slug}`) }
        : null;
    },
    async blog(blogKey) {
      const { data } = await admin
        .from('blogs')
        .select('title, slug, owner:profiles!blogs_owner_key_fkey(handle)')
        .eq('key', blogKey)
        .maybeSingle();
      const owner = data?.owner as { handle: string } | { handle: string }[] | null | undefined;
      const handle = Array.isArray(owner) ? owner[0]?.handle : owner?.handle;
      // Only a posted blog has a link.
      return data?.slug && handle
        ? { title: data.title ?? 'your blog', url: absoluteUrl(`/@${handle}/blog/${data.slug}`) }
        : null;
    },
    async person(key) {
      const { data } = await admin.from('profiles').select('handle, name').eq('key', key).maybeSingle();
      return data ? { name: data.name ?? data.handle, url: absoluteUrl(`/@${data.handle}`) } : null;
    },
    async claimBudget(kind) {
      const { data, error } = await admin.rpc('claim_email_budget', { p_kind: kind, p_limit: budget });
      return !error && data === true;
    },
    overBudget() {
      // Once a day is enough to act on: upgrade Resend at the first one (spec B §3.5).
      const day = new Date().toISOString().slice(0, 10);
      if (warnedDay === day) return;
      warnedDay = day;
      console.warn('Notification email budget reached for today');
    },
    send: (email) => sendWithResend(email),
  };
}

/**
 * notification_sent for the bell item, then the email, then notification_sent for the email if
 * it went out. The recipient is the event's user_id (analytics v2 §3.2).
 */
async function notify(event: NotifyEvent & { actorKey: string }, about: NotifiedAbout) {
  const sent = (channel: 'bell' | 'email') =>
    trackServer(
      'notification_sent',
      event.recipientKey,
      notificationSentProperties(about, event.actorKey, channel),
    );
  await sent('bell');
  const outcome = await notifyByEmail(event, serverDeps());
  if (outcome === 'sent') await sent('email');
  if (outcome === 'failed') console.error('Notification email failed'); // no user text, no address
}

/** Emails a Quest's owner about a like or comment (never about their own). */
export async function notifyQuestOwner(event: {
  kind: Extract<EmailKind, 'like' | 'comment'>;
  tripKey: string;
  actorKey: string;
  commentBody?: string;
}) {
  const admin = createAdminSupabase();
  const { data } = await admin.from('trips').select('owner_key').eq('key', event.tripKey).maybeSingle();
  if (!data || data.owner_key === event.actorKey) return;
  await notify(
    { ...event, recipientKey: data.owner_key as string },
    { kind: event.kind, content: 'quest', contentKey: event.tripKey },
  );
}

/** Emails a blog's writer about a like or comment (never about their own; blogs spec §3.6). */
export async function notifyBlogOwner(event: {
  kind: Extract<EmailKind, 'like' | 'comment'>;
  blogKey: string;
  actorKey: string;
  commentBody?: string;
}) {
  const admin = createAdminSupabase();
  const { data } = await admin.from('blogs').select('owner_key').eq('key', event.blogKey).maybeSingle();
  if (!data || data.owner_key === event.actorKey) return;
  await notify(
    { ...event, recipientKey: data.owner_key as string },
    { kind: event.kind, content: 'blog', contentKey: event.blogKey },
  );
}

/** Emails someone that a person followed them (first follow only; spec C §3.3, F-B2). */
export async function notifyFollowed(event: { followeeKey: string; followerKey: string }) {
  await notify(
    { kind: 'follow', recipientKey: event.followeeKey, actorKey: event.followerKey },
    { kind: 'follow' },
  );
}
