-- v2 step 23: what the `checkin` Edge Function needs to check students in at lauriercs.org/checkin.
--
-- The function signs in with the service role key, which until now could not see `v2` at all. Rather than open
-- the tables to it, it gets four functions that do exactly the check-in and nothing else. They run with their
-- owner's rights, and only the service role may call them, so the page's visitors (who use the anon key) can't
-- skip the function and its rate limits by calling them directly.
--
-- Checking the code, the time and duplicates happens here, in one statement, next to `checkin_window`, which is
-- still the one place that says when check-in is open. The function checks the input and the rate limits.

begin;

-- One row per check-in try, to slow down anyone guessing codes. Only a keyed hash of the visitor's IP is kept,
-- never the IP itself, and rows older than the 10-minute window are deleted as new tries come in.
create table v2.checkin_attempts (
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  -- `submit` for every try, `wrong_code` for a try with the wrong code.
  kind text not null check (kind in ('submit', 'wrong_code')),
  created_at timestamptz not null default now()
);
create index checkin_attempts_by_ip on v2.checkin_attempts (ip_hash, kind, created_at);
create index checkin_attempts_by_age on v2.checkin_attempts (created_at);

-- Nobody reads or writes this table through the API; only the functions below touch it.
alter table v2.checkin_attempts enable row level security;
revoke all on v2.checkin_attempts from public, anon, authenticated, service_role;

-- What the check-in page shows: the event check-in is about right now (see `checkin_event`), without its id or
-- code. `state` is `open` while its window is open and `next` before; `enabled` is whether check-in is on. The
-- page is a guest list, so it also gets the event's day and place, and how many are on its list (only a count:
-- never who).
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
    attendance integer
  )
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select c.title, c.enabled, c.state, c.opens_at, e.date, e.format, e.building_code, e.room,
    (select count(*)::integer from v2.event_attendance as a where a.event_id = c.event_id)
  from v2.checkin_event() as c
  join v2.events as e on e.id = c.event_id;
$$;

-- How many check-in tries an IP has made in the last 10 minutes, of each kind. Older tries are deleted first,
-- so the table only ever holds the last 10 minutes.
create function v2.checkin_recent_attempts(ip_hash text)
  returns table (submits integer, wrong_codes integer)
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
begin
  delete from v2.checkin_attempts as a where a.created_at < now() - interval '10 minutes';
  return query
    select
      (count(*) filter (where a.kind = 'submit'))::integer,
      (count(*) filter (where a.kind = 'wrong_code'))::integer
    from v2.checkin_attempts as a
    where a.ip_hash = checkin_recent_attempts.ip_hash;
end;
$$;

create function v2.checkin_record_attempt(ip_hash text, kind text)
  returns void
  language sql
  volatile
  security definer
  set search_path = ''
as $$
  insert into v2.checkin_attempts (ip_hash, kind) values (ip_hash, kind);
$$;

-- Checks someone in to the event whose check-in is open now, if `code` is its code. Returns what happened:
-- `closed` (no check-in is open), `wrong_code`, `redirect` with the event's Google Form (nothing is saved, the
-- form counts them), `already` (this email is on the list) or `saved`. `source` is `qr` when the code came from
-- the QR code's link and `typed` when they typed it. The table's own checks still refuse a bad name or email.
-- For `saved` and `already`, also their line on the guest list (1 for the first in) and when they checked in.
create function v2.checkin_submit(code text, first_name text, last_name text, email text, source text)
  returns table (result text, form_url text, list_number integer, checked_in_at timestamptz)
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
declare
  open_event record;
  saved boolean;
  entry record;
begin
  if source is null or source not in ('qr', 'typed') then
    raise exception 'checkin_submit: source must be qr or typed, not %', source;
  end if;

  select c.event_id, c.code, c.form_url
  into open_event
  from v2.checkin_event() as e
  join v2.event_checkin as c on c.event_id = e.event_id
  where e.state = 'open' and c.enabled;

  if not found then
    return query select 'closed', null::text, null::integer, null::timestamptz;
    return;
  end if;
  if open_event.code is null or open_event.code <> upper(checkin_submit.code) then
    return query select 'wrong_code', null::text, null::integer, null::timestamptz;
    return;
  end if;
  if open_event.form_url is not null then
    return query select 'redirect', open_event.form_url, null::integer, null::timestamptz;
    return;
  end if;

  insert into v2.event_attendance (event_id, first_name, last_name, email, source)
  values (open_event.event_id, checkin_submit.first_name, checkin_submit.last_name, checkin_submit.email,
    checkin_submit.source)
  -- Named by its constraint: in PL/pgSQL, `(event_id, email)` would clash with the `email` argument.
  on conflict on constraint event_attendance_one_per_person do nothing;
  saved := found;

  -- Their line is how many got on the list up to and including them, so it stays the same if they come back.
  select a.created_at,
    (select count(*)::integer from v2.event_attendance as b
      where b.event_id = a.event_id and (b.created_at, b.id) <= (a.created_at, a.id)) as list_number
  into entry
  from v2.event_attendance as a
  where a.event_id = open_event.event_id and a.email = checkin_submit.email;

  return query select case when saved then 'saved' else 'already' end, null::text, entry.list_number,
    entry.created_at;
end;
$$;

-- Only the Edge Function (the service role) may run these. It needs to see the schema to call them, but gets no
-- rights on any table in it.
revoke execute on function
  v2.checkin_status(), v2.checkin_recent_attempts(text), v2.checkin_record_attempt(text, text),
  v2.checkin_submit(text, text, text, text, text)
  from public, anon, authenticated;
grant usage on schema v2 to service_role;
grant execute on function
  v2.checkin_status(), v2.checkin_recent_attempts(text), v2.checkin_record_attempt(text, text),
  v2.checkin_submit(text, text, text, text, text)
  to service_role;

commit;
