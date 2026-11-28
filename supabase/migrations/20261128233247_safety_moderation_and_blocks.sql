-- Phase 7: safety (report content, block users and automatic follow cleanup).
-- Required for Apple App Store and Google Play user-generated content compliance.

-- ---------------------------------------------------------------------
-- 1. Privileges on blocks and reports
-- ---------------------------------------------------------------------
revoke update on table public.blocks from anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Blocking a user immediately drops follows in both directions
-- ---------------------------------------------------------------------
create or replace function public.on_block_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from follows
  where (follower_id = new.blocker_id and following_id = new.blocked_id)
     or (follower_id = new.blocked_id and following_id = new.blocker_id);
  return null;
end;
$$;

create or replace trigger blocks_cleanup_follows
  after insert on public.blocks
  for each row execute function public.on_block_insert();

-- ---------------------------------------------------------------------
-- 3. Server-side validation and anti-spam limits on reports
-- ---------------------------------------------------------------------
create or replace function public.check_report_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent int;
  v_dup    boolean;
begin
  new.reason := btrim(new.reason);
  if char_length(new.reason) < 1 or char_length(new.reason) > 500 then
    raise exception 'report_reason_length' using errcode = '22023';
  end if;

  if tg_op = 'INSERT' and new.reporter_id is not null then
    select exists (
      select 1 from reports
      where reporter_id = new.reporter_id
        and target_type = new.target_type
        and target_id = new.target_id
        and status = 'open'
    ) into v_dup;

    if v_dup then
      raise exception 'report_already_open' using errcode = '23505';
    end if;

    select count(*) into v_recent
    from reports
    where reporter_id = new.reporter_id
      and created_at > now() - interval '24 hours';

    if v_recent >= 20 then
      raise exception 'report_rate_limit' using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

create or replace trigger reports_check_write
  before insert on public.reports
  for each row execute function public.check_report_write();

revoke execute on function
  public.on_block_insert(),
  public.check_report_write()
from public, anon, authenticated;

-- Partial index to speed up duplicate open report checks per reporter.
create index if not exists reports_reporter_open_ix
  on public.reports (reporter_id, target_type, target_id)
  where status = 'open';
