import { escapeHtml } from './escape';
import type { EmailKind } from './links';

// The notification emails (spec B §3.5): plain and short. User text is escaped and cut. People
// are named by @handle only (decision 0005); "Someone" when the person is gone or unknown.

export type NotificationEmail = {
  kind: EmailKind;
  /** What was liked or commented on (blogs spec §3.6). Default 'quest'. */
  target?: 'quest' | 'blog';
  /** The Quest's or the blog's title. */
  questTitle?: string;
  /** Absolute URL of the Quest or blog (like, comment) or the follower's profile (follow). */
  url: string;
  /** Without the @. */
  actorHandle?: string;
  commentBody?: string;
  unsubscribeUrl: string;
};

const cut = (text: string, length: number) => {
  const chars = [...text.replace(/\s+/g, ' ').trim()];
  return chars.length > length ? `${chars.slice(0, length - 1).join('')}…` : chars.join('');
};

export function buildNotificationEmail(email: NotificationEmail) {
  const thing = email.target === 'blog' ? 'blog' : 'Quest';
  const title = cut(email.questTitle ?? `your ${thing}`, 60);
  const name = email.actorHandle ? `@${cut(email.actorHandle, 40)}` : 'Someone';
  const subject =
    email.kind === 'like'
      ? `${name} liked your ${thing} ${title}`
      : email.kind === 'comment'
        ? `${name} commented on ${title}`
        : `${name} started following you on OnQuest`;
  const line =
    email.kind === 'comment' && email.commentBody
      ? `${name} commented on ${title}: "${cut(email.commentBody, 140)}"`
      : subject;
  const link = `${email.url}${email.url.includes('?') ? '&' : '?'}n=email`;
  const action = email.kind === 'follow' ? 'See their profile' : `Open your ${thing}`;
  const stop =
    email.kind === 'like'
      ? 'Stop emails about likes'
      : email.kind === 'comment'
        ? 'Stop emails about comments'
        : 'Stop emails about new followers';

  const html = [
    `<p>${escapeHtml(line)}</p>`,
    `<p><a href="${escapeHtml(link)}">${action}</a></p>`,
    `<p style="font-size:12px">You get this because of your OnQuest settings. ` +
      `<a href="${escapeHtml(email.unsubscribeUrl)}">${stop}</a></p>`,
  ].join('\n');
  const text = `${line}\n\n${action}: ${link}\n\n${stop}: ${email.unsubscribeUrl}\n`;
  return { subject, html, text };
}
