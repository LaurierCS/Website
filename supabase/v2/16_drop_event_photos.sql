-- v2 step 17: remove the old cover-row table. Posters now live on events and gallery photos live in photos.
--
-- This step deliberately leaves events.location in place until the live location check has passed and a separate
-- reviewed step is ready. It never changes storage buckets or files.
--
-- Run once. Swap `commit` for `rollback` at the bottom for a dry run.

begin;

set local lock_timeout = '5s';

do $$
begin
  if exists (
    select 1
    from v2.events as e
    join v2.event_photos as ph on ph.event_id = e.id and ph.is_cover
    where e.poster_path is null or e.poster_path <> ph.path
  ) then
    raise exception 'An event cover is missing or differs from events.poster_path. Resolve the poster mismatch first.';
  end if;

  if exists (select 1 from v2.event_photos where not is_cover) then
    raise exception 'Non-cover event_photos rows remain. Review and migrate or remove them before dropping the table.';
  end if;
end;
$$;

drop table v2.event_photos;

commit;
