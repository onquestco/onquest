-- 18. Like notifications name who liked (OQ-23; docs/decisions/0005-named-like-notifications.md).
-- Spec B §3.5 and blogs spec §3.6 used to keep likes anonymous; the CTO reversed that on 8 Dec
-- 2026. Additive only, so the previous release keeps working on the same data:
--   - the "likes store no actor" check goes, nothing else in the table changes;
--   - set_like and set_blog_like store the liker as actor_key (they already store it in saved_by);
--   - list_my_notifications keeps its arguments and every returned field, and now also returns
--     `actor` on a like group: the newest liker who still has a profile. Old like rows have no
--     actor_key but always recorded the liker in saved_by, so they get a name too.
-- Every replaced function starts from its latest definition (named next to it) and keeps its
-- arguments, defaults, returned fields and grants.

-- 1. Drop the check (kind <> 'like' or actor_key is null) from migration 10. It was created
--    without a name, so find it by what it says rather than trusting the generated name.
do $$
declare
  check_name text;
begin
  select c.conname into check_name
  from pg_constraint c
  where c.conrelid = 'public.notifications'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%actor_key IS NULL%';
  if check_name is null then
    raise exception 'notifications: the likes-store-no-actor check was not found';
  end if;
  execute format('alter table public.notifications drop constraint %I', check_name);
end $$;

-- 2. set_like (migration 10, unchanged since): the like notification now stores the liker.
create or replace function public.set_like(p_trip_key uuid, p_liked boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  liker    uuid := public.require_user();
  now_ts   timestamptz := clock_timestamp();
  trip_owner uuid;
  live     public.likes;
  notified boolean := false;
begin
  if not public.can_see_trip(p_trip_key, liker) then
    raise exception 'not visible' using errcode = 'OQ404';
  end if;
  select owner_key into trip_owner from public.trips where key = p_trip_key;
  -- Serialises one person's taps on one Quest, so two at once can't both insert.
  perform pg_advisory_xact_lock(hashtext(p_trip_key::text || '/' || liker::text));
  select * into live from public.likes where trip_key = p_trip_key and likes.user_key = liker;

  if p_liked and live.key is null then
    if trip_owner <> liker and not exists (
      select 1 from public.likes_archive a where a.trip_key = p_trip_key and a.user_key = liker
    ) then
      insert into public.notifications (key, recipient_key, kind, actor_key, trip_key, comment_key,
        saved_at, saved_by, save_reason)
      values (gen_random_uuid(), trip_owner, 'like', liker, p_trip_key, null, now_ts, liker, 'create');
      notified := true;
    end if;
    insert into public.likes (key, trip_key, user_key, saved_at, saved_by, save_reason)
    values (gen_random_uuid(), p_trip_key, liker, now_ts, liker, 'create');
  elsif not p_liked and live.key is not null then
    insert into public.likes_archive (key, trip_key, user_key, saved_at, saved_by, save_reason, archived_at)
    values (live.key, live.trip_key, live.user_key, live.saved_at, live.saved_by, live.save_reason, now_ts);
    delete from public.likes where key = live.key;
  end if;

  return jsonb_build_object(
    'liked', p_liked,
    -- The owner was told (bell): the server sends the matching email.
    'notified', notified,
    'like_count', (select count(*) from public.likes where trip_key = p_trip_key));
end $$;

-- 3. set_blog_like (migration 17): the same change.
create or replace function public.set_blog_like(p_blog_key uuid, p_liked boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  liker      uuid := public.require_user();
  now_ts     timestamptz := clock_timestamp();
  blog_owner uuid;
  live       public.blog_likes;
  notified   boolean := false;
begin
  if not public.can_see_blog(p_blog_key, liker) then
    raise exception 'not visible' using errcode = 'OQ404';
  end if;
  select owner_key into blog_owner from public.blogs where key = p_blog_key;
  -- Serialises one person's taps on one blog, so two at once can't both insert.
  perform pg_advisory_xact_lock(hashtext('blog-like/' || p_blog_key::text || '/' || liker::text));
  select * into live from public.blog_likes l where l.blog_key = p_blog_key and l.user_key = liker;

  if p_liked and live.key is null then
    if blog_owner <> liker and not exists (
      select 1 from public.blog_likes_archive a where a.blog_key = p_blog_key and a.user_key = liker
    ) then
      insert into public.notifications (key, recipient_key, kind, actor_key, trip_key, blog_key, comment_key,
        saved_at, saved_by, save_reason)
      values (gen_random_uuid(), blog_owner, 'like', liker, null, p_blog_key, null, now_ts, liker, 'create');
      notified := true;
    end if;
    insert into public.blog_likes (key, blog_key, user_key, saved_at, saved_by, save_reason)
    values (gen_random_uuid(), p_blog_key, liker, now_ts, liker, 'create');
  elsif not p_liked and live.key is not null then
    insert into public.blog_likes_archive (key, blog_key, user_key, saved_at, saved_by, save_reason, archived_at)
    values (live.key, live.blog_key, live.user_key, live.saved_at, live.saved_by, live.save_reason, now_ts);
    delete from public.blog_likes where key = live.key;
  end if;

  return jsonb_build_object(
    'liked', p_liked,
    -- The owner was told (bell): the server sends the matching email.
    'notified', notified,
    'like_count', (select count(*) from public.blog_likes where blog_key = p_blog_key));
end $$;

-- 4. list_my_notifications (migration 17). Same arguments and fields. A like group now also has
--    `actor`: its newest liker who still has a profile (`liker`), taken from actor_key, or from
--    saved_by on like rows written before this migration. No such person: no `actor`, as before.
create or replace function public.list_my_notifications(p_limit int default 30, p_before text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (
    select auth.uid() as key,
      coalesce((select r.seen_until from public.notification_reads r where r.key = auth.uid()), '-infinity') as seen_until
  ),
  mine as (
    select n.*, liker.key as liker_key
    from public.notifications n
    cross join me
    left join public.profiles liker
      on n.kind = 'like' and liker.key = coalesce(n.actor_key, n.saved_by)
    where n.recipient_key = me.key and (p_before is null or n.saved_at < p_before::timestamptz)
  ),
  grouped as (
    select (array_agg(key order by saved_at desc))[1] as key, 'like'::text as kind, max(saved_at) as saved_at,
      count(*)::int as like_count,
      (array_agg(liker_key order by saved_at desc) filter (where liker_key is not null))[1] as actor_key,
      trip_key, blog_key, null::uuid as comment_key
    from mine where kind = 'like'
    group by trip_key, blog_key, (saved_at at time zone 'UTC')::date
    union all
    select key, kind, saved_at, null, actor_key, trip_key, blog_key, comment_key from mine where kind <> 'like'
  ),
  page as (
    select * from grouped order by saved_at desc, key desc limit least(greatest(coalesce(p_limit, 30), 1), 50)
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'key', g.key, 'kind', g.kind, 'saved_at', g.saved_at, 'unread', g.saved_at > me.seen_until,
    'like_count', g.like_count,
    'actor', case when g.actor_key is not null then (
      select jsonb_build_object('handle', a.handle, 'name', coalesce(a.name, a.handle), 'avatar_url', a.avatar_url)
      from public.profiles a where a.key = g.actor_key) end,
    'quest', case when g.trip_key is not null then (
      select jsonb_build_object('key', t.key, 'title', coalesce(t.title, 'your Quest'),
        'path', '/@' || owner.handle || '/' || t.slug,
        'cover_photo_key', coalesce(t.cover_photo_key::text, t.photos -> 0 ->> 'id'),
        'photo_folder', t.owner_key::text || '/' || t.key::text)
      from public.trips t join public.profiles owner on owner.key = t.owner_key where t.key = g.trip_key) end,
    -- Only a posted blog has a path; reactions need a posted blog, so this always holds.
    'blog', case when g.blog_key is not null then (
      select jsonb_build_object('key', b.key, 'title', coalesce(b.title, 'your blog'),
        'path', '/@' || owner.handle || '/blog/' || b.slug,
        'cover_photo_key', b.photos -> 0 ->> 'id',
        'photo_folder', b.owner_key::text || '/' || b.key::text)
      from public.blogs b join public.profiles owner on owner.key = b.owner_key
      where b.key = g.blog_key and b.slug is not null) end,
    'comment_excerpt', coalesce(
      (select left(c.body, 80) from public.comments c where c.key = g.comment_key),
      (select left(c.body, 80) from public.blog_comments c where c.key = g.comment_key))
  )) order by g.saved_at desc, g.key desc), '[]'::jsonb)
  from page g, me;
$$;

-- 5. Grants: all three functions are replaced in place and keep theirs (set_like and
--    list_my_notifications from migration 10/11, set_blog_like from migration 17: authenticated).
