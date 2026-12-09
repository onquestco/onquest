import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { asServiceRole, blogFunctions } from './blogHelpers';
import { ageNotifications, GOA, GOKARNA } from './socialHelpers';
import { ALEX, createTestDatabase, NEWCOMER, STRANGER } from './testDatabase';

// Migration 18 (OQ-23, decision 0005): like notifications name the liker. Like rows written before
// it have no actor_key, only saved_by; they must get the liker's handle too. Everything else the
// bell returned stays exactly as it was, except likes that have since been unliked, which go.

const MIGRATION_18 = '20261208120000_18_named_like_notifications.sql';
const migrationsBefore18 = readdirSync(join(process.cwd(), 'supabase', 'migrations'))
  .filter((file) => file.endsWith('.sql'))
  .sort()
  .indexOf(MIGRATION_18);

type Item = { key: string; kind: string; like_count?: number; actor?: { handle: string }; quest?: { key: string } };
let test: Awaited<ReturnType<typeof createTestDatabase>>;
let before: Item[];
let after: Item[];
let blogKey = '';
const bell = async () =>
  (await test.queryAs<{ result: Item[] }>(ALEX, 'select public.list_my_notifications() as result'))[0]?.result ?? [];

beforeAll(async () => {
  expect(migrationsBefore18).toBeGreaterThan(0);
  test = await createTestDatabase({ upTo: migrationsBefore18 });
  await test.addUser(STRANGER);
  await test.addUser(NEWCOMER);
  await test.queryAs(STRANGER, `select public.save_profile(null, '{"handle": "sam", "name": "Sam"}')`);
  await test.queryAs(NEWCOMER, `select public.save_profile(null, '{"handle": "riya", "name": "Riya"}')`);
  // Old-shape rows: written by migration 10/17's functions, so like rows have no actor_key.
  await test.queryAs(STRANGER, 'select public.set_follow($1, true)', [ALEX]);
  await test.queryAs(STRANGER, 'select public.set_like($1, true)', [GOA]);
  await test.queryAs(NEWCOMER, 'select public.set_like($1, true)', [GOA]);
  await test.queryAs(NEWCOMER, 'select public.post_comment($1, $2)', [GOKARNA, 'Lovely coast']);
  await asServiceRole(test, 'select public.grant_feature_access($1, $2)', ['blogs', 'alex']);
  blogKey = (await blogFunctions(test).posted(ALEX, { slug: 'goa-on-15k' })).key;
  await test.queryAs(STRANGER, 'select public.set_blog_like($1, true)', [blogKey]);
  // A like that was later taken back: the old bell still lists it, the new one doesn't.
  await test.queryAs(NEWCOMER, 'select public.set_like($1, true)', [GOKARNA]);
  await test.queryAs(NEWCOMER, 'select public.set_like($1, false)', [GOKARNA]);
  await ageNotifications(test.db); // past migration 18's one-minute wait
  const named = await test.db.query<{ n: number }>(
    `select count(*) n from public.notifications where kind = 'like' and actor_key is not null`,
  );
  expect(Number(named.rows[0]?.n)).toBe(0);

  before = await bell();
  await test.migrateRest();
  after = await bell();
}, 60_000);

const withoutActor = (item: Item | undefined) =>
  Object.fromEntries(Object.entries(item ?? {}).filter(([name]) => name !== 'actor'));
const isUnliked = (item: Item) => item.kind === 'like' && item.quest?.key === GOKARNA;

describe('after migration 18', () => {
  it('returns the same items in the same order, with the same fields apart from like actors', () => {
    const kept = before.filter((item) => !isUnliked(item));
    expect(kept).toHaveLength(before.length - 1);
    expect(after.map((item) => item.key)).toEqual(kept.map((item) => item.key));
    after.forEach((item, i) => {
      if (item.kind === 'like') expect(withoutActor(item)).toEqual(withoutActor(kept[i]));
      else expect(item).toEqual(kept[i]);
    });
    expect(before.filter((item) => item.kind === 'like').every((item) => !item.actor)).toBe(true);
  });

  it('names the newest liker of old-shape like rows from saved_by', () => {
    const likes = after.filter((item) => item.kind === 'like');
    const questLikes = likes.find((item) => item.quest?.key === GOA);
    expect(questLikes).toMatchObject({ like_count: 2, actor: { handle: 'riya' } });
    const blogLikes = likes.find((item) => !item.quest);
    expect(blogLikes).toMatchObject({ like_count: 1, actor: { handle: 'sam' } });
  });

  it('drops an old like whose liker has since unliked', () => {
    expect(after.some(isUnliked)).toBe(false);
  });

  it('never emails old like rows: the previous code already emailed them', async () => {
    const claimed = await asServiceRole<{ result: unknown[] }>(
      test,
      'select public.claim_due_like_emails(70, 20) as result',
    );
    expect(claimed[0]?.result).toEqual([]);
  });

  it('stores the liker on new like notifications (the old check is gone)', async () => {
    await test.queryAs(STRANGER, 'select public.set_like($1, true)', [GOKARNA]);
    const rows = await test.db.query<{ actor_key: string }>(
      `select actor_key from public.notifications where kind = 'like' and trip_key = $1 and actor_key is not null`,
      [GOKARNA],
    );
    expect(rows.rows.map((row) => row.actor_key)).toEqual([STRANGER]);
    await ageNotifications(test.db);
    const newest = (await bell()).find((item) => item.kind === 'like' && item.quest?.key === GOKARNA);
    expect(newest).toMatchObject({ like_count: 1, actor: { handle: 'sam' } });
  });
});
