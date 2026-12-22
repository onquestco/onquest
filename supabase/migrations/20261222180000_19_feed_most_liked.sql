-- Home feed by most liked (founder, 22 Dec 2026; decision 0006). Replaces the migration 17
-- definition of list_home_feed with the same arguments and the same fields, so the previous
-- release keeps working. Only the order changes:
--   1. most likes first (Quest and blog likes counted the same way, as on their cards),
--   2. then the newest first (a post with no likes yet sits below every liked one, newest on top),
--   3. then key, so paging is stable.
-- Comments and age no longer weigh in here. quest_score is unchanged and still ranks
-- suggestions, trending, Explore and search.
create or replace function public.list_home_feed(p_now timestamptz, p_limit int default 10, p_offset int default 0)
returns jsonb language sql stable security definer set search_path = '' as $$
  with at as (
    select least(coalesce(p_now, now()), now()) as now_ts
  ),
  candidates as (
    select (q.trip).key as key, q.like_count, (q.trip).published_at, q.trip, null::public.blogs as blog
    from at, public.public_quests_scored(at.now_ts) q
    where exists (select 1 from public.follows f
                  where f.follower_key = auth.uid() and f.followee_key = (q.trip).owner_key)
    union all
    select (s.blog).key, s.like_count, (s.blog).published_at, null::public.trips, s.blog
    from at, public.public_blogs_scored(at.now_ts) s
    where exists (select 1 from public.follows f
                  where f.follower_key = auth.uid() and f.followee_key = (s.blog).owner_key)
  ),
  page as (
    select * from candidates
    order by like_count desc, published_at desc, key
    limit least(greatest(coalesce(p_limit, 10), 1), 20) offset greatest(coalesce(p_offset, 0), 0)
  )
  select coalesce(jsonb_agg(
    -- (row).key, not "row is not null": that is false for a row with any null column.
    case when (p.trip).key is not null
      then public.quest_card_json(p.trip) || jsonb_build_object('type', 'quest',
        'liked_by_me', exists (select 1 from public.likes l where l.trip_key = p.key and l.user_key = auth.uid()))
      else public.blog_card_json(p.blog) || jsonb_build_object('type', 'blog',
        'liked_by_me', exists (select 1 from public.blog_likes l where l.blog_key = p.key and l.user_key = auth.uid()))
    end
    order by p.like_count desc, p.published_at desc, p.key), '[]'::jsonb)
  from page p;
$$;
