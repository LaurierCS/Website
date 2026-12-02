-- v2 step 20: drop the old free-text `events.location`. Every event now says where it is with a building and room,
-- or is online; step 14 copied the old text into those.
--
-- Run it only once the admin and the site that no longer read `location` are deployed: the versions before them
-- select the column and would fail to load events. It stops if any in-person event still has only its old text
-- and no building, so no place is lost.
--
-- Run once. Swap `commit` for `rollback` at the bottom for a dry run.

begin;

set local lock_timeout = '5s';

do $$
begin
  if exists (
    select 1 from v2.events
    where location is not null and format = 'in_person' and building_code is null
  ) then
    raise exception 'An in-person event has only its old location text. Pick its building in the admin first.';
  end if;
end;
$$;

alter table v2.events drop column location;

commit;
