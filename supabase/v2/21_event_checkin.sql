-- v2 step 22: event check-in. Students check in at lauriercs.org/checkin with a 4-letter code shown at the event;
-- the team sees who came on the event's Check-in tab and can add, remove, import and export people by hand.
--
-- An event's check-in settings (on or off, the code, a Google Form to send people to instead) are their own table,
-- not columns on `events`: everyone can read `events`, and the code must stay secret, or anyone could check in
-- from home. Only admins can read or change the settings and the attendance. Students never touch either table:
-- the `checkin` Edge Function checks the code and saves their check-in with its own key.
--
-- Check-in opens 15 minutes before an event starts and closes when it ends (3 hours after the start when it has
-- no end time), in Toronto time. `checkin_window` is the one place that rule lives.

begin;

-- Settings for one event's check-in. An event with no row has check-in off and no code yet.
create table v2.event_checkin (
  event_id uuid primary key references v2.events (id) on delete cascade,
  enabled boolean not null default false,
  -- 4 capital letters, never I, L or O, which look like numbers.
  code text check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ]{4}$'),
  -- When set, people who enter the right code are sent to this form instead of being checked in here.
  form_url text check (form_url ~ '^https://\S+$')
);

-- Who came to an event. One row per person per event: the same email again means "already checked in".
create table v2.event_attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references v2.events (id) on delete cascade,
  first_name text not null check (first_name = btrim(first_name) and char_length(first_name) between 1 and 60),
  last_name text not null check (last_name = btrim(last_name) and char_length(last_name) between 1 and 60),
  -- A Laurier email: a student username (4 letters and 4 digits, short last names padded with x) at
  -- mylaurier.ca, or a staff address at wlu.ca.
  email text not null check (
    email ~ '^[a-z]{4}[0-9]{4}@mylaurier\.ca$' or email ~ '^[a-z0-9.]+@wlu\.ca$'
  ),
  -- Answers to extra questions, by question: empty for now; a Google Form import keeps its other columns here.
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object'),
  -- How they got on the list: scanned the QR code, typed the code, added by an admin, or imported from a CSV.
  source text not null check (source in ('qr', 'typed', 'manual', 'import')),
  -- The name of the admin who added them by hand, as the admin shows it; only for `manual`.
  added_by text check (added_by = btrim(added_by) and char_length(added_by) between 1 and 100),
  created_at timestamptz not null default now(),
  constraint event_attendance_one_per_person unique (event_id, email),
  constraint event_attendance_added_by_manual check ((source = 'manual') = (added_by is not null))
);

-- Only admins read and change check-in. Attendance rows are never edited: a mistake is removed and added again.
alter table v2.event_checkin enable row level security;
alter table v2.event_attendance enable row level security;

create policy "Admins read" on v2.event_checkin for select to authenticated using ((select public.is_admin()));
create policy "Admins insert" on v2.event_checkin for insert to authenticated
  with check ((select public.is_admin()));
create policy "Admins update" on v2.event_checkin for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete" on v2.event_checkin for delete to authenticated using ((select public.is_admin()));

create policy "Admins read" on v2.event_attendance for select to authenticated using ((select public.is_admin()));
create policy "Admins insert" on v2.event_attendance for insert to authenticated
  with check ((select public.is_admin()));
create policy "Admins delete" on v2.event_attendance for delete to authenticated
  using ((select public.is_admin()));

-- Grants are set here rather than left to the schema's defaults, so neither table is ever readable without
-- signing in, and nobody can truncate them through the API.
revoke all on v2.event_checkin, v2.event_attendance from public, anon, authenticated;
grant select, insert, update, delete on v2.event_checkin to authenticated;
grant select, insert, delete on v2.event_attendance to authenticated;

-- The admin's list of who came updates live as people check in. Realtime still applies the read policy above.
alter publication supabase_realtime add table v2.event_attendance;

-- When an event's check-in is open: from 15 minutes before it starts until it ends, or until 3 hours after the
-- start when it has no end time, in Toronto time. An event with no start time gets an empty range, so it never
-- opens. Moving the event's time moves the window. The admin reads it as a field on the event (`checkin_window`).
create function v2.checkin_window(e v2.events)
  returns tstzrange
  language sql
  stable
  security invoker
  set search_path = ''
as $$
  select case
    when e.start_time is null then 'empty'::tstzrange
    else tstzrange(
      ((e.date + e.start_time) at time zone 'America/Toronto') - interval '15 minutes',
      coalesce(
        (e.date + e.end_time) at time zone 'America/Toronto',
        ((e.date + e.start_time) at time zone 'America/Toronto') + interval '3 hours'
      ),
      '[)'
    )
  end;
$$;

-- The event check-in is about right now: the one whose window is open (`open`), otherwise the next one coming up
-- (`next`), otherwise no row. Only one LCS event runs at a time; if windows ever overlap, the earlier start wins.
-- A coming-up event with no start time is still `next`, with no times, so the team is reminded to set one.
-- It never returns the code.
create function v2.checkin_event()
  returns table (
    event_id uuid,
    title text,
    enabled boolean,
    state text,
    opens_at timestamptz,
    closes_at timestamptz
  )
  language sql
  stable
  security invoker
  set search_path = ''
as $$
  with timed as (
    select e.id, e.title, e.date, e.start_time, v2.checkin_window(e) as w, coalesce(c.enabled, false) as enabled
    from v2.events as e
    left join v2.event_checkin as c on c.event_id = e.id
  ),
  candidates as (
    select t.*, case when t.w @> now() then 'open' else 'next' end as state
    from timed as t
    where t.w @> now()
      or lower(t.w) > now()
      or (t.start_time is null and t.date >= (now() at time zone 'America/Toronto')::date)
  )
  select c.id, c.title, c.enabled, c.state, lower(c.w), upper(c.w)
  from candidates as c
  order by c.state = 'open' desc, c.date, c.start_time nulls last
  limit 1;
$$;

-- Adds people from a CSV (a Google Form export, or an earlier export) to an event. People already on its list are
-- skipped, not changed. All or nothing: one row the table refuses (like a non-Laurier email) undoes the whole
-- call. Runs as the caller, so only an admin's import is saved. Returns how many were added and skipped.
create function v2.import_attendance(event_id uuid, rows jsonb)
  returns table (added integer, skipped integer)
  language sql
  volatile
  security invoker
  set search_path = ''
as $$
  with added as (
    insert into v2.event_attendance (event_id, first_name, last_name, email, answers, source)
    select import_attendance.event_id, btrim(r.first_name), btrim(r.last_name), lower(btrim(r.email)),
      coalesce(r.answers, '{}'), 'import'
    from jsonb_to_recordset(rows) as r (first_name text, last_name text, email text, answers jsonb)
    on conflict (event_id, email) do nothing
    returning 1
  )
  select count(*)::integer, (jsonb_array_length(rows) - count(*))::integer
  from added;
$$;

-- Supabase lets every API role run new functions by default. These are for signed-in admins: the policies decide
-- what they can see and save. `checkin_window` only reads an event's own times, which are public anyway.
revoke execute on function
  v2.checkin_window(v2.events), v2.checkin_event(), v2.import_attendance(uuid, jsonb)
  from public, anon;
grant execute on function
  v2.checkin_window(v2.events), v2.checkin_event(), v2.import_attendance(uuid, jsonb)
  to authenticated;

commit;
