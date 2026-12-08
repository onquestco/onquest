import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { asServiceRole, blogFunctions } from './blogHelpers';
import { GOA, GOKARNA } from './socialHelpers';
import { ALEX, createTestDatabase, NEWCOMER, STRANGER } from './testDatabase';

// Migration 18 (OQ-23, decision 0005): like notifications name the liker. Like rows written before
// it have no actor_key, only saved_by; they must get the liker's handle too. Everything else the
// bell returned stays exactly as it was, and a liker without a profile is still nobody.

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
  // A like whose liker has no profile any more (or never had one): stays "Someone".
  await test.db.query(
    `insert into public.notifications (key, recipient_key, kind, trip_key, saved_at, saved_by, save_reason)
     values (gen_random_uuid(), $1, 'like', $2, now() - interval '2 days', $3, 'create')`,
    [ALEX, GOKARNA, randomUUID()],
  );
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

describe('after migration 18', () => {
  it('returns the same items in the same order, with the same fields apart from like actors', () => {
    expect(after.map((item) => item.key)).toEqual(before.map((item) => item.key));
    after.forEach((item, i) => {
      if (item.kind === 'like') expect(withoutActor(item)).toEqual(withoutActor(before[i]));
      else expect(item).toEqual(before[i]);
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

  it('leaves out the actor when the liker has no profile', () => {
    const unknown = after.find((item) => item.kind === 'like' && item.quest?.key === GOKARNA);
    expect(unknown).toMatchObject({ like_count: 1 });
    expect(unknown).not.toHaveProperty('actor');
  });

  it('stores the liker on new like notifications (the old check is gone)', async () => {
    await test.queryAs(STRANGER, 'select public.set_like($1, true)', [GOKARNA]);
    const rows = await test.db.query<{ actor_key: string }>(
      `select actor_key from public.notifications where kind = 'like' and trip_key = $1 and actor_key is not null`,
      [GOKARNA],
    );
    expect(rows.rows.map((row) => row.actor_key)).toEqual([STRANGER]);
    const newest = (await bell()).find((item) => item.kind === 'like' && item.quest?.key === GOKARNA);
    expect(newest).toMatchObject({ like_count: 1, actor: { handle: 'sam' } });
  });
});
