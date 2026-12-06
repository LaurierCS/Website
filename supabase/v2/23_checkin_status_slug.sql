-- v2 step 24: `checkin_status()` also returns the event's `slug`, so the check-in page can link to the next
-- event's page (lauriercs.org/events/<slug>) while check-in is closed. Everyone can already read `events.slug`;
-- this only passes it through the function the Edge Function calls.
--
-- Postgres can't add a column to what a function returns in place, so the function is dropped and made again,
-- with the same rights as step 23: only the service role may run it.

begin;

drop function v2.checkin_status();

-- What the check-in page shows: the event check-in is about right now (see `checkin_event`), without its id or
-- code. `state` is `open` while its window is open and `next` before; `enabled` is whether check-in is on. The
-- page is a guest list, so it also gets the event's day and place, and how many are on its list (only a count:
-- never who), and its slug for a link to its page (null until it has one).
create function v2.checkin_status()
  returns table (
    title text,
    enabled boolean,
    state text,
    opens_at timestamptz,
    date date,
    format text,
    building_code text,
    room text,
    attendance integer,
    slug text
  )
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select c.title, c.enabled, c.state, c.opens_at, e.date, e.format, e.building_code, e.room,
    (select count(*)::integer from v2.event_attendance as a where a.event_id = c.event_id),
    e.slug
  from v2.checkin_event() as c
  join v2.events as e on e.id = c.event_id;
$$;

revoke execute on function v2.checkin_status() from public, anon, authenticated;
grant execute on function v2.checkin_status() to service_role;

commit;
