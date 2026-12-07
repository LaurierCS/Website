-- v2 step 26: feedback after check-in, tied to the same browser that checked in and visible only to the team.
--
-- The browser gets a random key from the `checkin` Edge Function and keeps it on that device. This database
-- stores only its hash, so an email address on the guest list is never enough to send feedback as that person.
-- The team can see each response beside the attendee, and the Edge Function is the only way to submit one.

begin;

-- Only the check-in function may see or set this key. Column grants keep it out of the admin and Realtime list.
alter table v2.event_attendance
  add column feedback_key_hash text unique;

revoke select, insert on v2.event_attendance from authenticated;
grant select (
  id, event_id, first_name, last_name, email, answers, source, added_by, created_at
) on v2.event_attendance to authenticated;
grant insert (
  event_id, first_name, last_name, email, answers, source, added_by, created_at
) on v2.event_attendance to authenticated;

-- One response per attendee. Keeping the event id here lets the admin watch one event without exposing the key.
create table v2.event_feedback (
  attendance_id uuid primary key references v2.event_attendance (id) on delete cascade,
  event_id uuid not null references v2.events (id) on delete cascade,
  rating numeric(2, 1) not null check (
    rating between 0.5 and 5 and rating * 2 = trunc(rating * 2)
  ),
  comment text check (
    comment is null or (comment = btrim(comment) and char_length(comment) between 1 and 1000)
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table v2.event_feedback enable row level security;
create policy "Admins read" on v2.event_feedback for select to authenticated
  using ((select public.is_admin()));

-- Responses go through the service-role functions below; admins only need to read them.
revoke all on v2.event_feedback from public, anon, authenticated;
grant select on v2.event_feedback to authenticated;

alter publication supabase_realtime add table v2.event_feedback;

-- The only place that says when a checked-in person may leave or change feedback.
create function v2.feedback_window(a v2.event_attendance)
  returns tstzrange
  language sql
  stable
  security invoker
  set search_path = ''
as $$
  with event_data as (
    select e.id, v2.checkin_window(e) as checkin
    from v2.events as e
    where e.id = a.event_id
  ),
  window_end as (
    select a.created_at + interval '30 minutes' as opens_at,
      least(
        coalesce(upper(event_data.checkin) + interval '3 days', 'infinity'::timestamptz),
        coalesce(next_event.opens_at, 'infinity'::timestamptz)
      ) as closes_at,
      event_data.checkin
    from event_data
    left join lateral (
      select lower(v2.checkin_window(e)) as opens_at
      from v2.events as e
      where not isempty(v2.checkin_window(e))
        and lower(v2.checkin_window(e)) > lower(event_data.checkin)
      order by lower(v2.checkin_window(e))
      limit 1
    ) as next_event on true
  )
  select case
    when a.feedback_key_hash is null or isempty(window_end.checkin)
      or window_end.closes_at < window_end.opens_at then 'empty'::tstzrange
    else tstzrange(window_end.opens_at, window_end.closes_at, '[)')
  end
  from window_end;
$$;

-- The check-in function returns the new key only on a new row. A repeat check-in cannot replace someone else's key.
drop function v2.checkin_submit(text, text, text, text, text);

create function v2.checkin_submit(
  code text,
  first_name text,
  last_name text,
  email text,
  source text,
  feedback_key_hash text default null
)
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

  insert into v2.event_attendance (
    event_id, first_name, last_name, email, source, feedback_key_hash
  )
  values (
    open_event.event_id, checkin_submit.first_name, checkin_submit.last_name, checkin_submit.email,
    checkin_submit.source, checkin_submit.feedback_key_hash
  )
  on conflict on constraint event_attendance_one_per_person do nothing;
  saved := found;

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

-- The key is the only lookup credential. Unknown keys have no status row to distinguish them from other visitors.
create function v2.feedback_status(feedback_key_hash text)
  returns table (
    title text,
    date date,
    slug text,
    category text,
    building_code text,
    room text,
    opens_at timestamptz,
    closes_at timestamptz,
    state text,
    rating numeric,
    comment text,
    updated_at timestamptz
  )
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select e.title, e.date, e.slug, e.category, e.building_code, e.room,
    lower(w.range), upper(w.range),
    case
      when not isempty(w.range) and now() < lower(w.range) then 'waiting'
      when w.range @> now() and f.attendance_id is not null then 'sent'
      when w.range @> now() then 'open'
      else 'closed'
    end,
    f.rating, f.comment, f.updated_at
  from v2.event_attendance as a
  join v2.events as e on e.id = a.event_id
  cross join lateral (select v2.feedback_window(a) as range) as w
  left join v2.event_feedback as f on f.attendance_id = a.id
  where a.feedback_key_hash = feedback_status.feedback_key_hash;
$$;

-- A response may be changed only while the attendee's own feedback window is open.
create function v2.feedback_submit(feedback_key_hash text, rating numeric, comment text)
  returns text
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
declare
  attendee record;
  feedback_range tstzrange;
begin
  select a.id, a.event_id, v2.feedback_window(a)
  into attendee
  from v2.event_attendance as a
  where a.feedback_key_hash = feedback_submit.feedback_key_hash
  for update;

  if not found then
    return 'unknown_key';
  end if;
  feedback_range := attendee.feedback_window;
  if isempty(feedback_range) then
    return 'closed';
  end if;
  if now() < lower(feedback_range) then
    return 'not_open_yet';
  end if;
  if not feedback_range @> now() then
    return 'closed';
  end if;

  insert into v2.event_feedback as response (attendance_id, event_id, rating, comment)
  values (attendee.id, attendee.event_id, feedback_submit.rating, nullif(btrim(feedback_submit.comment), ''))
  on conflict on constraint event_feedback_pkey do update
    set rating = excluded.rating, comment = excluded.comment, updated_at = now();

  if not found then
    return 'unknown_key';
  end if;
  return 'saved';
end;
$$;

-- Count feedback submissions alongside check-in attempts, keeping the new count last for existing callers.
alter table v2.checkin_attempts drop constraint checkin_attempts_kind_check;
alter table v2.checkin_attempts add constraint checkin_attempts_kind_check
  check (kind in ('submit', 'wrong_code', 'feedback'));

drop function v2.checkin_recent_attempts(text);
create function v2.checkin_recent_attempts(ip_hash text)
  returns table (submits integer, wrong_codes integer, feedbacks integer)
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
      (count(*) filter (where a.kind = 'wrong_code'))::integer,
      (count(*) filter (where a.kind = 'feedback'))::integer
    from v2.checkin_attempts as a
    where a.ip_hash = checkin_recent_attempts.ip_hash;
end;
$$;

-- Supabase grants new functions to everyone by default. Only the Edge Function may call these service functions.
revoke execute on function
  v2.checkin_submit(text, text, text, text, text, text), v2.feedback_status(text),
  v2.feedback_submit(text, numeric, text), v2.checkin_recent_attempts(text)
  from public, anon, authenticated;
grant execute on function
  v2.checkin_submit(text, text, text, text, text, text), v2.feedback_status(text),
  v2.feedback_submit(text, numeric, text), v2.checkin_recent_attempts(text)
  to service_role;

commit;
