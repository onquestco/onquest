import { beforeAll, describe, expect, it } from 'vitest';
import { asServiceRole, blogFunctions } from './blogHelpers';
import { createSocialDatabase, GOA, GOKARNA } from './socialHelpers';
import { ALEX, NEWCOMER, STRANGER } from './testDatabase';

// A like reaches the owner (bell, unread count, email) only once it is a minute old and still
// liked (migration 18, CTO 8 Dec 2026): a quick like-then-unlike never notifies or names anyone.
// Time moves with ageNotifications (two minutes back) instead of waiting.

type Item = { kind: string; like_count?: number; actor?: { handle: string }; quest?: { key: string }; blog?: { key: string } };
type Claim = { key: string; recipient_key: string; actor_key: string; trip_key?: string; blog_key?: string };

let db: Awaited<ReturnType<typeof createSocialDatabase>>;
let blogKey = '';
const likes = async () =>
  (await db.one<Item[]>(ALEX, 'select public.list_my_notifications() as result')).filter(
    (item) => item.kind === 'like',
  );
const unread = () => db.one<number>(ALEX, 'select public.count_unread_notifications() as result');
const claim = async () =>
  (await asServiceRole<{ result: Claim[] }>(db, 'select public.claim_due_like_emails(70, 20) as result'))[0]
    ?.result ?? [];

beforeAll(async () => {
  db = await createSocialDatabase();
  const blogs = blogFunctions(db);
  await blogs.grant('alex');
  blogKey = (await blogs.posted(ALEX, { slug: 'goa-on-15k' })).key;
}, 30_000);

describe('like notifications wait a minute', () => {
  it('a like under a minute old is not in the bell, the count or the email queue', async () => {
    await db.like(STRANGER, GOA);
    expect(await likes()).toEqual([]);
    expect(await unread()).toBe(0);
    expect(await claim()).toEqual([]);
  });

  it('like then unlike within the minute: nothing, even once the minute has passed', async () => {
    await db.like(NEWCOMER, GOKARNA);
    await db.like(NEWCOMER, GOKARNA, false);
    await db.ageNotifications();
    const shown = await likes();
    expect(shown.some((item) => item.quest?.key === GOKARNA)).toBe(false);
    expect(JSON.stringify(shown)).not.toContain('riya');
    expect((await claim()).some((row) => row.trip_key === GOKARNA)).toBe(false);
  });

  it('a like over a minute old and still liked is shown and counted', async () => {
    // STRANGER's GOA like from the first test is now two minutes old.
    expect(await likes()).toEqual([
      expect.objectContaining({
        like_count: 1,
        actor: expect.objectContaining({ handle: 'sam' }),
        quest: expect.objectContaining({ key: GOA }),
      }),
    ]);
    expect(await unread()).toBe(1);
    // Already claimed for email by the previous test's claim, so never again.
    expect(await claim()).toEqual([]);
  });

  it('claims a due like for email exactly once, with who and what', async () => {
    await blogFunctions(db).like(NEWCOMER, blogKey);
    expect(await claim()).toEqual([]); // under a minute
    await db.ageNotifications();
    const claimed = await claim();
    expect(claimed).toEqual([
      expect.objectContaining({ recipient_key: ALEX, actor_key: NEWCOMER, blog_key: blogKey }),
    ]);
    expect(claimed[0]).not.toHaveProperty('trip_key');
    expect(await claim()).toEqual([]);
    expect(
      await db.count(`select count(*) n from public.email_send_log where key = $1 and kind = 'like'`, [
        claimed[0]?.key,
      ]),
    ).toBe(1);
  });

  it('a blog like unliked within the minute is never shown or emailed', async () => {
    const other = (await blogFunctions(db).posted(ALEX, { slug: 'second-blog' })).key;
    await blogFunctions(db).like(STRANGER, other);
    await blogFunctions(db).like(STRANGER, other, false);
    await db.ageNotifications();
    expect((await likes()).some((item) => item.blog?.key === other)).toBe(false);
    expect((await claim()).some((row) => row.blog_key === other)).toBe(false);
  });

  it("doesn't claim emails past today's budget, or for someone who switched like emails off", async () => {
    await blogFunctions(db).like(STRANGER, blogKey);
    await db.ageNotifications();
    const none = await asServiceRole<{ result: Claim[] }>(
      db,
      'select public.claim_due_like_emails(0, 20) as result',
    );
    expect(none[0]?.result).toEqual([]);
    await asServiceRole(db, 'select public.save_profile_settings_as_admin($1, $2)', [
      ALEX,
      JSON.stringify({ emailOnLike: false }),
    ]);
    expect(await claim()).toEqual([]);
  });
});
