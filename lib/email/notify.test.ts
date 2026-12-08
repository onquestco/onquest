import { beforeEach, describe, expect, it } from 'vitest';
import { notifyByEmail, type NotifyDeps } from './notify';
import { sendWithResend, type OutgoingEmail } from './resend';

// Resend is mocked: switches, the budget and what goes out.

const OWNER = '00000000-0000-4000-8000-000000000001';
const SAM = '00000000-0000-4000-8000-000000000002';
let sent: OutgoingEmail[];
let warnings: number;

function deps(overrides: Partial<NotifyDeps> = {}, settings: Record<string, unknown> = {}): NotifyDeps {
  return {
    recipient: async () => ({ email: 'owner@example.com', settings }),
    quest: async () => ({ title: 'Goa trip', url: 'https://onquest.in/@riya/goa' }),
    blog: async () => ({ title: 'Goa on 15k', url: 'https://onquest.in/@riya/blog/goa-on-15k' }),
    person: async () => ({ handle: 'sam', url: 'https://onquest.in/@sam' }),
    claimBudget: async () => true,
    overBudget: () => void (warnings += 1),
    send: async (email) => {
      sent.push(email);
      return 'sent';
    },
    ...overrides,
  };
}

beforeEach(() => {
  sent = [];
  warnings = 0;
  process.env.EMAIL_LINK_SECRET = 'v1:test-secret';
});

describe('notifyByEmail', () => {
  it('emails the owner about a like, naming the liker by @handle (decision 0005)', async () => {
    expect(
      await notifyByEmail({ kind: 'like', recipientKey: OWNER, actorKey: SAM, tripKey: 'k' }, deps()),
    ).toBe('sent');
    expect(sent[0]?.subject).toBe('@sam liked your Quest Goa trip');
    expect(sent[0]?.unsubscribeUrl).toContain('/email/unsubscribe?');
  });

  it('says "Someone" when the liker is unknown or their account is gone', async () => {
    await notifyByEmail({ kind: 'like', recipientKey: OWNER, tripKey: 'k' }, deps());
    await notifyByEmail(
      { kind: 'like', recipientKey: OWNER, actorKey: SAM, tripKey: 'k' },
      deps({ person: async () => null }),
    );
    expect(sent.map((email) => email.subject)).toEqual([
      'Someone liked your Quest Goa trip',
      'Someone liked your Quest Goa trip',
    ]);
  });

  it('tags the link to the page with ?src=email (analytics v2 §4.4), not the unsubscribe link', async () => {
    await notifyByEmail({ kind: 'like', recipientKey: OWNER, tripKey: 'k' }, deps());
    await notifyByEmail(
      { kind: 'comment', recipientKey: OWNER, actorKey: SAM, blogKey: 'b', commentBody: 'Hi' },
      deps(),
    );
    await notifyByEmail({ kind: 'follow', recipientKey: OWNER, actorKey: SAM }, deps());
    const pages = [
      'https://onquest.in/@riya/goa',
      'https://onquest.in/@riya/blog/goa-on-15k',
      'https://onquest.in/@sam',
    ];
    pages.forEach((page, i) => {
      expect(sent[i]?.text).toContain(`${page}?src=email`);
      expect(sent[i]?.html).toContain(`${page}?src=email`);
      expect(sent[i]?.unsubscribeUrl).not.toContain('src=');
    });
  });

  it('respects the switch: the bell still shows it, no email', async () => {
    const off = deps({}, { emailOnComment: false });
    expect(
      await notifyByEmail(
        { kind: 'comment', recipientKey: OWNER, actorKey: SAM, tripKey: 'k', commentBody: 'Hi' },
        off,
      ),
    ).toBe('switched_off');
    expect(sent).toEqual([]);
  });

  it('stops at the daily budget and raises the warning', async () => {
    const full = deps({ claimBudget: async () => false });
    expect(await notifyByEmail({ kind: 'like', recipientKey: OWNER, tripKey: 'k' }, full)).toBe(
      'over_budget',
    );
    expect(sent).toEqual([]);
    expect(warnings).toBe(1);
  });

  it('never throws, even when a lookup fails', async () => {
    const broken = deps({ recipient: async () => Promise.reject(new Error('db down')) });
    expect(await notifyByEmail({ kind: 'like', recipientKey: OWNER, tripKey: 'k' }, broken)).toBe('failed');
  });

  it('emails a blog writer with blog wording, linking to the blog (blogs spec §3.6)', async () => {
    expect(
      await notifyByEmail({ kind: 'like', recipientKey: OWNER, actorKey: SAM, blogKey: 'b' }, deps()),
    ).toBe('sent');
    expect(sent[0]?.subject).toBe('@sam liked your blog Goa on 15k');
    expect(sent[0]?.text).toContain('https://onquest.in/@riya/blog/goa-on-15k?src=email&n=email');
    expect(
      await notifyByEmail(
        { kind: 'comment', recipientKey: OWNER, actorKey: SAM, blogKey: 'b', commentBody: 'Nice' },
        deps(),
      ),
    ).toBe('sent');
    expect(sent[1]?.subject).toBe('@sam commented on Goa on 15k');
    expect(sent[1]?.text).toContain('Open your blog');
  });

  it('sends nothing for a blog without Resend set up: not_configured (the bell still has it)', async () => {
    const withoutResend = deps({ send: (email) => sendWithResend(email, { apiKey: '' }) });
    expect(await notifyByEmail({ kind: 'like', recipientKey: OWNER, blogKey: 'b' }, withoutResend)).toBe(
      'not_configured',
    );
  });

  it('fails quietly when the blog has no link (never posted, or gone)', async () => {
    expect(await notifyByEmail({ kind: 'like', recipientKey: OWNER, blogKey: 'b' }, deps({ blog: async () => null }))).toBe(
      'failed',
    );
    expect(sent).toEqual([]);
  });
});
