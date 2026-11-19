-- Phase 5: rankings (pg_cron refresh + ranked_places with place metadata) and personal lists
-- (column privileges, server-side integrity & limits, atomic add and fractional reorder).

-- ---------------------------------------------------------------------
-- 1. Rankings refresh schedule (every 15 min) + initial refresh
-- ---------------------------------------------------------------------
refresh materialized view concurrently public.place_rankings;

select cron.schedule(
  'refresh-place-rankings',
  '*/15 * * * *',
  $$refresh materialized view concurrently public.place_rankings$$
);

-- ---------------------------------------------------------------------
-- 2. ranked_places(): top_places with kind, service_modes and area_name for ranking rows
-- ---------------------------------------------------------------------
create or replace function public.ranked_places(
  p_city_id    smallint,
  p_tag_slug   text default null,
  p_min_raters int default 3,
  p_limit      int default 50
)
returns table (
  id uuid,
  slug text,
  name text,
  kind place_kind,
  service_modes service_mode[],
  area_name text,
  raters bigint,
  avg_rating numeric,
  score numeric
)
language sql stable
security invoker
set search_path = public
as $$
  select
    p.id,
    p.slug,
    p.name,
    p.kind,
    p.service_modes,
    a.name as area_name,
    r.raters,
    round(r.avg_rating, 1) as avg_rating,
    r.score
  from place_rankings r
  join places p on p.id = r.place_id
  left join areas a on a.id = p.area_id
  where r.city_id = p_city_id
    and p.status = 'active'
    and r.raters >= greatest(1, coalesce(p_min_raters, 3))
    and (p_tag_slug is null or exists (
          select 1 from place_tags pt
          join tags t on t.id = pt.tag_id
          where pt.place_id = p.id and t.slug = p_tag_slug))
  order by r.score desc, r.raters desc, p.name
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

revoke execute on function public.ranked_places(smallint, text, int, int) from public;
grant execute on function public.ranked_places(smallint, text, int, int) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Column-level UPDATE privileges for lists, list_items, saves
-- ---------------------------------------------------------------------
revoke update on table public.lists from anon, authenticated;
grant update (title, tag_id, is_ranked, is_public) on table public.lists to authenticated;

revoke update on table public.list_items from anon, authenticated;
grant update (position, note) on table public.list_items to authenticated;

revoke update on table public.saves from anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Server-side integrity and limits for lists and list_items
-- ---------------------------------------------------------------------
create or replace function public.check_list_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  new.title := btrim(new.title);
  if char_length(new.title) < 1 or char_length(new.title) > 80 then
    raise exception 'list_title_length' using errcode = '22023';
  end if;

  if tg_op = 'INSERT' then
    select count(*) into v_count from lists where user_id = new.user_id;
    if v_count >= 50 then
      raise exception 'list_limit_reached' using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

create or replace trigger lists_check_write
  before insert or update on public.lists
  for each row execute function public.check_list_write();

create or replace function public.check_list_item_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind  list_kind;
  v_count int;
begin
  if new.note is not null then
    new.note := nullif(btrim(new.note), '');
  end if;

  if tg_op = 'INSERT' then
    select kind into v_kind from lists where id = new.list_id;
    if v_kind is null then
      raise exception 'list_not_found' using errcode = 'P0002';
    end if;

    if v_kind = 'places' and (new.place_id is null or new.dish_id is not null) then
      raise exception 'list_kind_mismatch' using errcode = '22023';
    end if;
    if v_kind = 'dishes' and (new.dish_id is null or new.place_id is not null) then
      raise exception 'list_kind_mismatch' using errcode = '22023';
    end if;

    select count(*) into v_count from list_items where list_id = new.list_id;
    if v_count >= 100 then
      raise exception 'list_items_limit_reached' using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

create or replace trigger list_items_check_write
  before insert or update on public.list_items
  for each row execute function public.check_list_item_write();

create or replace function public.on_list_item_touch_list()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update lists
  set updated_at = now()
  where id = coalesce(new.list_id, old.list_id);
  return null;
end;
$$;

create or replace trigger list_items_touch_list
  after insert or update or delete on public.list_items
  for each row execute function public.on_list_item_touch_list();

revoke execute on function
  public.check_list_write(),
  public.check_list_item_write(),
  public.on_list_item_touch_list()
from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. RPCs: add_place_to_list() and move_list_item()
-- ---------------------------------------------------------------------
create or replace function public.add_place_to_list(
  p_list_id  uuid,
  p_place_id uuid,
  p_note     text default null
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_existing uuid;
  v_next_pos double precision;
  v_item_id  uuid;
begin
  select id into v_existing
  from list_items
  where list_id = p_list_id and place_id = p_place_id;

  if v_existing is not null then
    if p_note is not null then
      update list_items set note = nullif(btrim(p_note), '') where id = v_existing;
    end if;
    return v_existing;
  end if;

  select coalesce(max(position), 0) + 1024
  into v_next_pos
  from list_items
  where list_id = p_list_id;

  insert into list_items (list_id, place_id, position, note)
  values (p_list_id, p_place_id, v_next_pos, p_note)
  returning id into v_item_id;

  return v_item_id;
end;
$$;

revoke execute on function public.add_place_to_list(uuid, uuid, text) from public;
grant execute on function public.add_place_to_list(uuid, uuid, text) to authenticated;

create or replace function public.move_list_item(
  p_item_id uuid,
  p_prev_id uuid default null,
  p_next_id uuid default null
)
returns double precision
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_list_id  uuid;
  v_prev_pos double precision;
  v_next_pos double precision;
  v_new_pos  double precision;
begin
  select list_id into v_list_id from list_items where id = p_item_id;
  if v_list_id is null then
    raise exception 'list_item_not_found' using errcode = 'P0002';
  end if;

  if p_prev_id is null and p_next_id is null then
    select position into v_new_pos from list_items where id = p_item_id;
    return v_new_pos;
  end if;

  if p_prev_id is not null then
    select position into v_prev_pos
    from list_items
    where id = p_prev_id and list_id = v_list_id;
    if v_prev_pos is null then
      raise exception 'invalid_neighbor' using errcode = '22023';
    end if;
  end if;

  if p_next_id is not null then
    select position into v_next_pos
    from list_items
    where id = p_next_id and list_id = v_list_id;
    if v_next_pos is null then
      raise exception 'invalid_neighbor' using errcode = '22023';
    end if;
  end if;

  if v_prev_pos is null then
    v_new_pos := case when v_next_pos > 0 then v_next_pos / 2.0 else v_next_pos - 1024.0 end;
  elsif v_next_pos is null then
    v_new_pos := v_prev_pos + 1024.0;
  else
    v_new_pos := (v_prev_pos + v_next_pos) / 2.0;
  end if;

  -- Renormalize when floating-point precision between neighbors is exhausted.
  if (v_prev_pos is not null and v_next_pos is not null and (
        abs(v_next_pos - v_prev_pos) < 1e-9 or v_new_pos <= v_prev_pos or v_new_pos >= v_next_pos
      ))
     or (v_prev_pos is null and v_next_pos is not null and (v_new_pos >= v_next_pos or v_new_pos = 0))
  then
    with ordered as (
      select id, row_number() over (order by position asc, created_at asc, id asc) * 1024.0 as pos
      from list_items
      where list_id = v_list_id and id <> p_item_id
    )
    update list_items li
    set position = o.pos
    from ordered o
    where li.id = o.id;

    if p_prev_id is not null then
      select position into v_prev_pos from list_items where id = p_prev_id;
    end if;
    if p_next_id is not null then
      select position into v_next_pos from list_items where id = p_next_id;
    end if;

    if v_prev_pos is null then
      v_new_pos := v_next_pos / 2.0;
    elsif v_next_pos is null then
      v_new_pos := v_prev_pos + 1024.0;
    else
      v_new_pos := (v_prev_pos + v_next_pos) / 2.0;
    end if;
  end if;

  update list_items set position = v_new_pos where id = p_item_id;
  return v_new_pos;
end;
$$;

revoke execute on function public.move_list_item(uuid, uuid, uuid) from public;
grant execute on function public.move_list_item(uuid, uuid, uuid) to authenticated;
