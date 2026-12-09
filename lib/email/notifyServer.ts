import 'server-only';
import { z } from 'zod';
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
// Like emails don't go out here: sendDueLikeEmails sends them once the like is a minute old and
// still liked (decision 0005), so a quick like-then-unlike never emails or names anyone.

const DEFAULT_DAILY_BUDGET = 70; // of Resend's free 100 a day, so sign-in links always fit
const LIKE_EMAILS_PER_RUN = 20; // one run stays well inside a function's time limit
let warnedDay = '';

const dailyBudget = () => Number(process.env.NOTIFY_EMAIL_DAILY_BUDGET) || DEFAULT_DAILY_BUDGET;

function serverDeps(): NotifyDeps {
  const admin = createAdminSupabase();
  const budget = dailyBudget();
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
      const { data } = await admin.from('profiles').select('handle').eq('key', key).maybeSingle();
      return data ? { handle: data.handle, url: absoluteUrl(`/@${data.handle}`) } : null;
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
  if (event.kind === 'like') return; // emailed later by sendDueLikeEmails, if still liked
  const outcome = await notifyByEmail(event, serverDeps());
  if (outcome === 'sent') await sent('email');
  if (outcome === 'failed') console.error('Notification email failed'); // no user text, no address
}

const DueLikesSchema = z.array(
  z.object({
    key: z.uuid(),
    recipient_key: z.uuid(),
    actor_key: z.uuid(),
    trip_key: z.uuid().optional(),
    blog_key: z.uuid().optional(),
  }),
);

/**
 * Emails the likes that are a minute old and still liked (claim_due_like_emails, migration 18).
 * The database claims each one once, inside today's budget, so overlapping runs never send twice.
 * Runs from /api/cron/like-emails and after every like; never throws.
 */
export async function sendDueLikeEmails(): Promise<{ claimed: number; sent: number }> {
  let sentCount = 0;
  try {
    const { data, error } = await createAdminSupabase().rpc('claim_due_like_emails', {
      p_budget: dailyBudget(),
      p_limit: LIKE_EMAILS_PER_RUN,
    });
    if (error) throw new Error('claim failed');
    const due = DueLikesSchema.parse(data);
    // The budget was claimed with each row: don't claim it again per email.
    const deps: NotifyDeps = { ...serverDeps(), claimBudget: async () => true };
    for (const like of due) {
      const content = like.blog_key ? 'blog' : 'quest';
      const contentKey = like.blog_key ?? like.trip_key;
      if (!contentKey) continue;
      const outcome = await notifyByEmail(
        {
          kind: 'like',
          recipientKey: like.recipient_key,
          actorKey: like.actor_key,
          tripKey: like.trip_key,
          blogKey: like.blog_key,
        },
        deps,
      );
      if (outcome === 'failed') console.error('Notification email failed'); // no user text, no address
      if (outcome !== 'sent') continue;
      sentCount += 1;
      await trackServer(
        'notification_sent',
        like.recipient_key,
        notificationSentProperties({ kind: 'like', content, contentKey }, like.actor_key, 'email'),
      );
    }
    return { claimed: due.length, sent: sentCount };
  } catch (error) {
    console.error('Sending like emails failed:', error instanceof Error ? error.name : 'unknown');
    return { claimed: 0, sent: sentCount };
  }
}

/** Tells a Quest's owner about a like (bell event; email later) or a comment (never their own). */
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

/** The same for a blog's writer (never about their own; blogs spec §3.6). */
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
