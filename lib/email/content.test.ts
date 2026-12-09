import { describe, expect, it } from 'vitest';
import { buildNotificationEmail } from './content';

const base = {
  url: 'https://onquest.in/@riya/goa',
  unsubscribeUrl: 'https://onquest.in/email/unsubscribe?u=1',
};

describe('buildNotificationEmail', () => {
  it('names who liked, commented or followed by @handle only (decision 0005)', () => {
    const like = buildNotificationEmail({ ...base, kind: 'like', questTitle: 'Goa trip', actorHandle: 'alok18' });
    expect(like.subject).toBe('@alok18 liked your Quest Goa trip');
    expect(like.text.startsWith('@alok18 liked your Quest Goa trip\n')).toBe(true);
    const follow = buildNotificationEmail({ ...base, kind: 'follow', actorHandle: 'alok18' });
    expect(follow.subject).toBe('@alok18 started following you on OnQuest');
  });

  it('says "Someone" when the person is gone or unknown', () => {
    expect(buildNotificationEmail({ ...base, kind: 'like', questTitle: 'Goa trip' }).subject).toBe(
      'Someone liked your Quest Goa trip',
    );
    expect(buildNotificationEmail({ ...base, kind: 'follow' }).subject).toBe(
      'Someone started following you on OnQuest',
    );
  });

  it('quotes the first 140 characters of a comment, escaped', () => {
    const email = buildNotificationEmail({
      ...base,
      kind: 'comment',
      questTitle: 'Goa trip',
      actorHandle: 'meera<script>',
      commentBody: `<b>Hi</b> ${'x'.repeat(200)}`,
    });
    expect(email.html.includes('<script>')).toBe(false);
    expect(email.html.includes('&lt;b&gt;Hi&lt;/b&gt;')).toBe(true);
    expect(email.text).toMatch(/: "<b>Hi<\/b> x+…"/);
    expect(email.text.split('"')[1]?.length).toBe(140);
  });

  it('links to the Quest with ?n=email and has a stop link', () => {
    const email = buildNotificationEmail({ ...base, kind: 'like', questTitle: 'Goa' });
    expect(email.text).toContain('https://onquest.in/@riya/goa?n=email');
    expect(email.text).toContain('Stop emails about likes: https://onquest.in/email/unsubscribe?u=1');
  });

  it('says "your blog" for a blog (blogs spec §3.6)', () => {
    const like = buildNotificationEmail({ ...base, kind: 'like', target: 'blog', questTitle: 'Goa on 15k' });
    expect(like.subject).toBe('Someone liked your blog Goa on 15k');
    expect(like.text).toContain('Open your blog:');
    const comment = buildNotificationEmail({
      ...base,
      kind: 'comment',
      target: 'blog',
      questTitle: 'Goa on 15k',
      actorHandle: 'meera',
      commentBody: 'Lovely',
    });
    expect(comment.subject).toBe('@meera commented on Goa on 15k');
    expect(comment.html).toContain('Open your blog');
    expect(comment.html.includes('your Quest')).toBe(false);
  });
});
