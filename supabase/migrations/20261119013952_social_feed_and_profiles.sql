-- Phase 6: social (follow, following feed, post likes, public profiles and people discovery).
-- All functions are security invoker with pinned search_path, no N+1 queries, and filter out
-- blocked users (CLAUDE.md §8).

-- ---------------------------------------------------------------------
-- 1. Privileges and indexes
-- ---------------------------------------------------------------------
revoke update on table public.follows from anon, authenticated;
revoke update on table public.post_likes from anon, authenticated;

create index if not exists posts_created_id_ix
  on public.posts (created_at desc, id desc);

create index if not exists profiles_search_trgm_ix
  on public.profiles
  using gin (immutable_unaccent(lower(username::text || ' ' || display_name)) extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------
-- 2. feed_posts(): keyset-paginated feed of followed people + own visits
-- ---------------------------------------------------------------------
create or replace function public.feed_posts(
  p_before_created_at timestamptz default null,
  p_before_id         uuid default null,
  p_limit             int default 20
)
returns table (
  id                  uuid,
  rating              smallint,
  mode                service_mode,
  spend_per_person_usd numeric,
  visited_on          date,
  body                text,
  likes_count         int,
  liked_by_me         boolean,
  created_at          timestamptz,
  author_id           uuid,
  author_username     text,
  author_display_name text,
  author_avatar_path  text,
  place_id            uuid,
  place_slug          text,
  place_name          text,
  place_area_name     text,
  photos              jsonb,
  dishes              jsonb
)
language sql stable
security invoker
set search_path = public
as $$
  with me as (select (select auth.uid()) as uid)
  select
    p.id,
    p.rating,
    p.mode,
    p.spend_per_person_usd,
    p.visited_on,
    p.body,
    p.likes_count,
    exists (
      select 1 from post_likes lk
      where lk.post_id = p.id and lk.user_id = me.uid
    ) as liked_by_me,
    p.created_at,
    pr.id as author_id,
    pr.username::text as author_username,
    pr.display_name as author_display_name,
    pr.avatar_path as author_avatar_path,
    pl.id as place_id,
    pl.slug as place_slug,
    pl.name as place_name,
    a.name as place_area_name,
    coalesce((
      select jsonb_agg(
        jsonb_build_object('id', ph.id, 'path', ph.storage_path)
        order by ph.position asc, ph.created_at asc
      )
      from (
        select id, storage_path, position, created_at
        from post_photos
        where post_id = p.id
        order by position asc, created_at asc
        limit 4
      ) ph
    ), '[]'::jsonb) as photos,
    coalesce((
      select jsonb_agg(
        jsonb_build_object('id', d.id, 'name', d.name, 'recommended', pd.recommended)
        order by pd.recommended desc, d.name asc
      )
      from post_dishes pd
      join dishes d on d.id = pd.dish_id
      where pd.post_id = p.id
    ), '[]'::jsonb) as dishes
  from posts p
  cross join me
  join profiles pr on pr.id = p.user_id
  join places pl on pl.id = p.place_id
  left join areas a on a.id = pl.area_id
  where me.uid is not null
    and pl.status = 'active'
    and (
      p.user_id = me.uid
      or exists (
        select 1 from follows f
        where f.follower_id = me.uid and f.following_id = p.user_id
      )
    )
    and not exists (
      select 1 from blocks b
      where b.blocker_id = me.uid and b.blocked_id = p.user_id
    )
    and (
      p_before_created_at is null
      or (p.created_at, p.id) < (p_before_created_at, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid))
    )
  order by p.created_at desc, p.id desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

revoke execute on function public.feed_posts(timestamptz, uuid, int) from public;
grant execute on function public.feed_posts(timestamptz, uuid, int) to authenticated;

-- ---------------------------------------------------------------------
-- 3. post_detail(): full visit view in one call
-- ---------------------------------------------------------------------
create or replace function public.post_detail(p_post_id uuid)
returns jsonb
language sql stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'id', p.id,
    'rating', p.rating,
    'mode', p.mode,
    'spend', p.spend_per_person_usd,
    'visited_on', p.visited_on,
    'body', p.body,
    'payment_methods', to_jsonb(p.payment_methods),
    'has_parking', p.has_parking,
    'likes_count', p.likes_count,
    'liked_by_me', exists (
      select 1 from post_likes lk
      where lk.post_id = p.id and lk.user_id = (select auth.uid())
    ),
    'created_at', p.created_at,
    'author', jsonb_build_object(
      'id', pr.id,
      'username', pr.username::text,
      'display_name', pr.display_name,
      'avatar_path', pr.avatar_path
    ),
    'place', jsonb_build_object(
      'id', pl.id,
      'slug', pl.slug,
      'name', pl.name,
      'kind', pl.kind,
      'service_modes', to_jsonb(pl.service_modes),
      'area_name', a.name
    ),
    'photos', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', ph.id, 'path', ph.storage_path, 'position', ph.position)
        order by ph.position asc, ph.created_at asc
      )
      from post_photos ph
      where ph.post_id = p.id
    ), '[]'::jsonb),
    'dishes', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', d.id, 'name', d.name, 'recommended', pd.recommended)
        order by pd.recommended desc, d.name asc
      )
      from post_dishes pd
      join dishes d on d.id = pd.dish_id
      where pd.post_id = p.id
    ), '[]'::jsonb)
  )
  from posts p
  join profiles pr on pr.id = p.user_id
  join places pl on pl.id = p.place_id
  left join areas a on a.id = pl.area_id
  where p.id = p_post_id
    and pl.status = 'active'
    and not exists (
      select 1 from blocks b
      where b.blocker_id = (select auth.uid()) and b.blocked_id = p.user_id
    );
$$;

revoke execute on function public.post_detail(uuid) from public;
grant execute on function public.post_detail(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. search_profiles(): find people to follow (or suggest active users)
-- ---------------------------------------------------------------------
create or replace function public.search_profiles(
  q           text default '',
  max_results int default 20
)
returns table (
  id              uuid,
  username        text,
  display_name    text,
  avatar_path     text,
  bio             text,
  posts_count     int,
  followers_count int,
  is_following    boolean
)
language sql stable
security invoker
set search_path = public, extensions
as $$
  with ctx as (
    select
      (select auth.uid()) as uid,
      immutable_unaccent(lower(ltrim(trim(coalesce(q, '')), '@'))) as nq
  )
  select
    pr.id,
    pr.username::text,
    pr.display_name,
    pr.avatar_path,
    pr.bio,
    pr.posts_count,
    pr.followers_count,
    exists (
      select 1 from follows f
      where f.follower_id = ctx.uid and f.following_id = pr.id
    ) as is_following
  from profiles pr
  cross join ctx
  where ctx.uid is not null
    and pr.id <> ctx.uid
    and not exists (
      select 1 from blocks b
      where b.blocker_id = ctx.uid and b.blocked_id = pr.id
    )
    and (
      char_length(ctx.nq) < 2
      or immutable_unaccent(lower(pr.username::text || ' ' || pr.display_name)) % ctx.nq
      or ctx.nq <% immutable_unaccent(lower(pr.username::text || ' ' || pr.display_name))
      or immutable_unaccent(lower(pr.username::text)) like '%' || ctx.nq || '%'
      or immutable_unaccent(lower(pr.display_name)) like '%' || ctx.nq || '%'
    )
  order by
    case when char_length(ctx.nq) >= 2 then
      greatest(
        similarity(immutable_unaccent(lower(pr.username::text)), ctx.nq),
        word_similarity(ctx.nq, immutable_unaccent(lower(pr.display_name)))
      )
    else 0 end desc,
    pr.posts_count desc,
    pr.followers_count desc,
    pr.username asc
  limit greatest(1, least(coalesce(max_results, 20), 50));
$$;

revoke execute on function public.search_profiles(text, int) from public;
grant execute on function public.search_profiles(text, int) to authenticated;

-- ---------------------------------------------------------------------
-- 5. place_summary(): add likes_count, liked_by_me and filter blocked authors in recent/photos
-- ---------------------------------------------------------------------
create or replace function public.place_summary(p_place_id uuid)
returns jsonb
language sql stable
security invoker
set search_path = public, extensions
as $$
  with visible as (
    select 1 from places where id = p_place_id
  ),
  latest as (
    select distinct on (user_id) user_id, rating, spend_per_person_usd
    from posts
    where place_id = p_place_id
    order by user_id, visited_on desc, created_at desc
  ),
  all_visits as (
    select * from posts where place_id = p_place_id
  )
  select case when not exists (select 1 from visible) then null else jsonb_build_object(
    'location', (
      select case when location is null then null
                  else jsonb_build_object('lat', st_y(location::geometry), 'lng', st_x(location::geometry)) end
      from places where id = p_place_id
    ),
    'visits', (select count(*) from all_visits),
    'raters', (select count(*) from latest),
    'avg_rating', (select round(avg(rating)::numeric, 1) from latest),
    'distribution', jsonb_build_array(
      jsonb_build_object('label', '9–10', 'count', (select count(*) from latest where rating >= 9)),
      jsonb_build_object('label', '7–8', 'count', (select count(*) from latest where rating between 7 and 8)),
      jsonb_build_object('label', '1–6', 'count', (select count(*) from latest where rating <= 6))
    ),
    'spend', (
      select case when count(*) = 0 then null else jsonb_build_object(
        'low', round(percentile_cont(0.25) within group (order by spend_per_person_usd)::numeric, 2),
        'high', round(percentile_cont(0.75) within group (order by spend_per_person_usd)::numeric, 2),
        'visits', count(*)
      ) end
      from all_visits
      where spend_per_person_usd is not null
        and visited_on > (now() at time zone 'America/Caracas')::date - 365
    ),
    'payments_visits', (select count(*) from all_visits where cardinality(payment_methods) > 0),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object('method', method, 'visits', n) order by n desc, method)
      from (
        select m as method, count(*) as n
        from all_visits, unnest(payment_methods) as m
        group by m
      ) pm
    ), '[]'::jsonb),
    'parking', jsonb_build_object(
      'yes', (select count(*) from all_visits where has_parking is true),
      'no', (select count(*) from all_visits where has_parking is false)
    ),
    'dishes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'recommended', recommend_count, 'mentions', mentions_count)
        order by recommend_count desc, mentions_count desc, name)
      from (
        select id, name, recommend_count, mentions_count from dishes
        where place_id = p_place_id and mentions_count > 0
        order by recommend_count desc, mentions_count desc, name
        limit 5
      ) d
    ), '[]'::jsonb),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'path', storage_path, 'author', username)
        order by created_at desc)
      from (
        select ph.id, ph.storage_path, ph.created_at, pr.username
        from post_photos ph
        join posts p on p.id = ph.post_id
        join profiles pr on pr.id = p.user_id
        where p.place_id = p_place_id
          and not exists (
            select 1 from blocks b
            where b.blocker_id = (select auth.uid()) and b.blocked_id = p.user_id
          )
        order by ph.created_at desc
        limit 12
      ) x
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(v order by (v->>'created_at') desc)
      from (
        select jsonb_build_object(
          'id', p.id, 'rating', p.rating, 'mode', p.mode,
          'spend', p.spend_per_person_usd, 'visited_on', p.visited_on,
          'body', p.body, 'created_at', p.created_at,
          'likes_count', p.likes_count,
          'liked_by_me', exists (
            select 1 from post_likes lk
            where lk.post_id = p.id and lk.user_id = (select auth.uid())
          ),
          'author', jsonb_build_object(
            'username', pr.username::text, 'display_name', pr.display_name, 'avatar_path', pr.avatar_path),
          'cover', (select ph.storage_path from post_photos ph
                    where ph.post_id = p.id order by ph.position limit 1)
        ) as v
        from posts p join profiles pr on pr.id = p.user_id
        where p.place_id = p_place_id
          and not exists (
            select 1 from blocks b
            where b.blocker_id = (select auth.uid()) and b.blocked_id = p.user_id
          )
        order by p.created_at desc
        limit 10
      ) r
    ), '[]'::jsonb)
  ) end;
$$;

revoke execute on function public.place_summary(uuid) from public;
grant execute on function public.place_summary(uuid) to anon, authenticated;
