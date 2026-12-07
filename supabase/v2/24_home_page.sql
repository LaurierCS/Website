-- v2 step 25: the live parts of the home page's desktop, and what the admin's Home page sets.
--
--   home_settings    one row: drawing on or off, the sticky note's lines, the room poster
--   polls            the poll ("What should the next workshop be?"), one open at a time
--   poll_options     a poll's 2 to 4 options and how many votes each has
--   doodle_strokes   what people drew on the LCS Paint board
--   hero_attempts    hashed IPs and times, to rate-limit votes and strokes
--
-- Anyone can read the first four, and pages watch them live. Visitors never write to them: a vote or a stroke goes
-- through the `hero` Edge Function, which checks it and rate-limits it, then calls `hero_vote` or `hero_draw`.
-- Admins change the settings directly and the rest through the functions at the end of this file.
--
-- Votes are counts on the options, not one row per vote: nothing about who voted is kept. The site remembers a
-- vote on the device that made it, so one vote per person isn't enforced; it's a fun poll, not an election.

begin;

-- Settings ------------------------------------------------------------------------------------------------------

-- Whether each of `lines` is trimmed and 1 to `max_length` characters long. A check can't read an array's items
-- itself, so it calls this.
create function v2.lines_fit(lines text[], max_length integer)
  returns boolean
  language sql
  immutable
  set search_path = ''
as $$
  select coalesce(bool_and(line = btrim(line) and char_length(line) between 1 and max_length), true)
  from unnest(lines) as line;
$$;

-- Exactly one row, so the admin always edits the same settings and the site always finds them.
create table v2.home_settings (
  id boolean primary key default true check (id),
  -- Off hides the Paint window on the home page. The strokes are kept, and the admin still shows the board.
  drawing_on boolean not null default true,
  -- The to-do lines on the sticky note, top to bottom.
  sticky_lines text[] not null default '{}' check (cardinality(sticky_lines) <= 3 and v2.lines_fit(sticky_lines, 28)),
  -- The poster on the clubhouse wall, in the `site-media` bucket; empty means the site's own default poster.
  room_poster_path text check (room_poster_path ~ '^room-poster/[^/]+$')
);

-- Starts with the lines from the design; the admin's Home page changes them.
insert into v2.home_settings (sticky_lines)
values (array['Go to Game Night', 'Update my resume', 'Create connections']);

-- Polls ---------------------------------------------------------------------------------------------------------

create table v2.polls (
  id uuid primary key default gen_random_uuid(),
  question text not null check (question = btrim(question) and char_length(question) between 1 and 80),
  -- When it closes by itself. Required, because the site says "closes Friday".
  closes_at timestamptz not null,
  -- When an admin closed it early, or when a newer poll replaced it.
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint polls_close_after_start check (closes_at > created_at)
);

create table v2.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references v2.polls (id) on delete cascade,
  -- 1 for the first option. The site colours options by position.
  position smallint not null check (position between 1 and 4),
  label text not null check (label = btrim(label) and char_length(label) between 1 and 40),
  votes integer not null default 0 check (votes >= 0),
  constraint poll_options_one_per_position unique (poll_id, position)
);
create unique index poll_options_one_per_label on v2.poll_options (poll_id, lower(label));

-- Whether a poll is open: not closed by hand and not past its close date. The one place that rule lives. It is
-- also a field on a poll (`select=*,poll_open`), so the site and the admin ask instead of working it out.
create function v2.poll_open(p v2.polls)
  returns boolean
  language sql
  stable
  security invoker
  set search_path = ''
as $$
  select p.closed_at is null and p.closes_at > now();
$$;

-- The poll that is open now, if any. Starting a poll closes the one before it, so there is at most one.
create function v2.open_poll()
  returns setof v2.polls
  language sql
  stable
  security invoker
  set search_path = ''
as $$
  select p.* from v2.polls as p where v2.poll_open(p) order by p.created_at desc limit 1;
$$;

-- Doodle board --------------------------------------------------------------------------------------------------

-- Whether `points` is a stroke the board can draw: x, y pairs from 0 to 1000 (the board's own units, so a drawing
-- looks the same at every size). A shape is its two corners or ends; a line drawn by hand has up to 400 points.
create function v2.stroke_points_fit(tool text, points smallint[])
  returns boolean
  language sql
  immutable
  set search_path = ''
as $$
  select cardinality(points) % 2 = 0
    and case when tool in ('rectangle', 'circle', 'line', 'arrow') then cardinality(points) = 4
      else cardinality(points) between 2 and 800 end
    and coalesce((select bool_and(point between 0 and 1000) from unnest(points) as point), false);
$$;

create table v2.doodle_strokes (
  id bigint generated always as identity primary key,
  -- The Paint window's tools. The eraser paints in the board's colour; it never removes anyone's strokes.
  tool text not null check (tool in ('pencil', 'brush', 'eraser', 'rectangle', 'circle', 'line', 'arrow')),
  -- One of the palette's colours by name, so the site draws it with its own colour tokens. None for the eraser.
  color text check (color in ('pink', 'orange', 'yellow', 'blue', 'sky', 'white')),
  size smallint not null check (size between 1 and 24),
  points smallint[] not null check (v2.stroke_points_fit(tool, points)),
  created_at timestamptz not null default now(),
  constraint doodle_strokes_eraser_has_no_color check ((tool = 'eraser') = (color is null))
);
-- The site reads the newest strokes, and undo removes the last few minutes: both go by time.
create index doodle_strokes_by_time on v2.doodle_strokes (created_at);

-- Rate limits ---------------------------------------------------------------------------------------------------

-- One row per vote or stroke tried, like `checkin_attempts`: only a keyed hash of the visitor's IP, never the IP,
-- and rows older than the 10-minute window are deleted as new tries come in.
create table v2.hero_attempts (
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  kind text not null check (kind in ('vote', 'draw')),
  created_at timestamptz not null default now()
);
create index hero_attempts_by_ip on v2.hero_attempts (ip_hash, kind, created_at);
create index hero_attempts_by_age on v2.hero_attempts (created_at);

-- Who can read and write ----------------------------------------------------------------------------------------

alter table v2.home_settings enable row level security;
alter table v2.polls enable row level security;
alter table v2.poll_options enable row level security;
alter table v2.doodle_strokes enable row level security;
alter table v2.hero_attempts enable row level security;

create policy "Anyone reads" on v2.home_settings for select to anon, authenticated using (true);
create policy "Admins update" on v2.home_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Anyone reads" on v2.polls for select to anon, authenticated using (true);
create policy "Anyone reads" on v2.poll_options for select to anon, authenticated using (true);
create policy "Anyone reads" on v2.doodle_strokes for select to anon, authenticated using (true);

-- Grants are set here rather than left to the schema's defaults. Admins may change the three settings and nothing
-- else directly; polls, votes and strokes only change through the functions below. Nobody reads the attempts.
revoke all on v2.home_settings, v2.polls, v2.poll_options, v2.doodle_strokes from public, anon, authenticated;
revoke all on v2.hero_attempts from public, anon, authenticated, service_role;
grant select on v2.home_settings, v2.polls, v2.poll_options, v2.doodle_strokes to anon, authenticated;
grant update (drawing_on, sticky_lines, room_poster_path) on v2.home_settings to authenticated;

-- Open pages see new votes, strokes, polls and settings as they happen.
alter publication supabase_realtime add table v2.home_settings, v2.polls, v2.poll_options, v2.doodle_strokes;

-- The room poster's bucket. Public, so the site shows it by URL; only admins list, upload, replace and delete, the
-- same as the buckets in step 2.
--
--   site-media/room-poster/<random>.<ext>   the clubhouse wall poster (v2.home_settings.room_poster_path)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 5 * 1024 * 1024,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

create policy "Admins see site media"
  on storage.objects for select to authenticated
  using (bucket_id = 'site-media' and (select public.is_admin()));

create policy "Admins upload site media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'site-media' and (select public.is_admin()));

create policy "Admins replace site media"
  on storage.objects for update to authenticated
  using (bucket_id = 'site-media' and (select public.is_admin()))
  with check (bucket_id = 'site-media' and (select public.is_admin()));

create policy "Admins delete site media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and (select public.is_admin()));

-- The home page keeps what it read until its area's version goes up (step 10). A vote only changes a count, which
-- pages get live, so it doesn't count as a change; a poll closing at its date doesn't either, so the site checks
-- `closes_at` itself.
insert into v2.site_data_versions (area) values ('home');

create trigger home_settings_bump_site_data_version after insert or update or delete or truncate
  on v2.home_settings for each statement execute function v2.bump_site_data_version('home');
create trigger polls_bump_site_data_version after insert or update or delete or truncate
  on v2.polls for each statement execute function v2.bump_site_data_version('home');
create trigger poll_options_bump_site_data_version after insert or delete or truncate
  on v2.poll_options for each statement execute function v2.bump_site_data_version('home');

-- What the hero Edge Function runs ------------------------------------------------------------------------------

-- How many votes and strokes an IP has tried in the last 10 minutes. Older tries are deleted first, so the table
-- only ever holds the last 10 minutes.
create function v2.hero_recent_attempts(ip_hash text)
  returns table (votes integer, strokes integer)
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
begin
  delete from v2.hero_attempts as a where a.created_at < now() - interval '10 minutes';
  return query
    select
      (count(*) filter (where a.kind = 'vote'))::integer,
      (count(*) filter (where a.kind = 'draw'))::integer
    from v2.hero_attempts as a
    where a.ip_hash = hero_recent_attempts.ip_hash;
end;
$$;

create function v2.hero_record_attempt(ip_hash text, kind text)
  returns void
  language sql
  volatile
  security definer
  set search_path = ''
as $$
  insert into v2.hero_attempts (ip_hash, kind) values (ip_hash, kind);
$$;

-- Adds one vote to `option_id`. Returns `saved`, `closed` (its poll isn't open) or `unknown` (no such option).
create function v2.hero_vote(option_id uuid)
  returns text
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
begin
  update v2.poll_options as o
  set votes = o.votes + 1
  from v2.polls as p
  where o.id = hero_vote.option_id and p.id = o.poll_id and v2.poll_open(p);
  if found then
    return 'saved';
  end if;
  return case when exists (select 1 from v2.poll_options as o where o.id = hero_vote.option_id) then 'closed'
    else 'unknown' end;
end;
$$;

-- Saves one stroke. Returns `saved`, or `drawing_off` while an admin has drawing turned off. The table's checks
-- refuse a stroke the function should never have sent.
create function v2.hero_draw(tool text, color text, size smallint, points smallint[])
  returns text
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
begin
  if not (select s.drawing_on from v2.home_settings as s) then
    return 'drawing_off';
  end if;
  insert into v2.doodle_strokes (tool, color, size, points)
  values (hero_draw.tool, hero_draw.color, hero_draw.size, hero_draw.points);
  return 'saved';
end;
$$;

-- What admins run ----------------------------------------------------------------------------------------------

-- These run with their owner's rights, because admins have no direct rights on polls or strokes, so each one
-- checks first that the caller is an admin.
create function v2.require_admin()
  returns void
  language plpgsql
  stable
  security invoker
  set search_path = ''
as $$
begin
  if not coalesce((select public.is_admin()), false) then
    raise exception 'Only admins can change the home page.' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

-- Starts a poll with `options` (2 to 4, in order) that closes at `closes_at`, and closes the poll that was open,
-- in one go. Returns the new poll's id.
create function v2.start_poll(question text, options text[], closes_at timestamptz)
  returns uuid
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
declare
  new_id uuid;
begin
  perform v2.require_admin();
  if cardinality(options) not between 2 and 4 then
    raise exception 'A poll has 2 to 4 options, not %.', cardinality(options) using errcode = 'check_violation';
  end if;

  -- Two admins starting polls at the same moment would otherwise leave two open.
  lock table v2.polls in share row exclusive mode;
  update v2.polls as p set closed_at = now() where p.closed_at is null;

  insert into v2.polls (question, closes_at) values (btrim(start_poll.question), start_poll.closes_at)
  returning id into new_id;
  insert into v2.poll_options (poll_id, position, label)
  select new_id, o.position, btrim(o.label)
  from unnest(start_poll.options) with ordinality as o (label, position);
  return new_id;
end;
$$;

-- Closes a poll early. Returns 1 if it was open, 0 if it was already closed or doesn't exist.
create function v2.close_poll(poll_id uuid)
  returns integer
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
declare
  closed integer;
begin
  perform v2.require_admin();
  update v2.polls as p set closed_at = now() where p.id = close_poll.poll_id and p.closed_at is null;
  get diagnostics closed = row_count;
  return closed;
end;
$$;

-- Removes the strokes drawn in the last 10 minutes, for when someone scribbles over the board. Returns how many.
create function v2.undo_recent_strokes()
  returns integer
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
declare
  removed integer;
begin
  perform v2.require_admin();
  delete from v2.doodle_strokes as s where s.created_at > now() - interval '10 minutes';
  get diagnostics removed = row_count;
  return removed;
end;
$$;

-- Removes every stroke. Returns how many.
create function v2.clear_board()
  returns integer
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
declare
  removed integer;
begin
  perform v2.require_admin();
  delete from v2.doodle_strokes as s where true;
  get diagnostics removed = row_count;
  return removed;
end;
$$;

-- Supabase lets every API role run new functions by default, so each one is granted on purpose:
--   - the poll rule, to everyone;
--   - the sticky note's check, to signed-in users, because it runs when an admin saves the lines;
--   - the Edge Function's, to the service role only;
--   - the admin ones, to signed-in users; each checks for an admin itself.
-- The functions above run as their owner, so they need no grant on the helpers they call.
revoke execute on function
  v2.lines_fit(text[], integer), v2.stroke_points_fit(text, smallint[]), v2.poll_open(v2.polls), v2.open_poll(),
  v2.hero_recent_attempts(text), v2.hero_record_attempt(text, text), v2.hero_vote(uuid),
  v2.hero_draw(text, text, smallint, smallint[]),
  v2.require_admin(), v2.start_poll(text, text[], timestamptz), v2.close_poll(uuid), v2.undo_recent_strokes(),
  v2.clear_board()
  from public, anon, authenticated;
grant execute on function v2.poll_open(v2.polls), v2.open_poll() to anon, authenticated;
grant execute on function v2.lines_fit(text[], integer) to authenticated;
grant execute on function
  v2.hero_recent_attempts(text), v2.hero_record_attempt(text, text), v2.hero_vote(uuid),
  v2.hero_draw(text, text, smallint, smallint[])
  to service_role;
grant execute on function
  v2.start_poll(text, text[], timestamptz), v2.close_poll(uuid), v2.undo_recent_strokes(), v2.clear_board()
  to authenticated;

-- Check before committing: the settings row with its three lines, the `home` area at 0, and three triggers.
select
  (select row_to_json(s) from v2.home_settings as s) as settings,
  (select version from v2.site_data_versions where area = 'home') as home_version,
  (select count(*) from pg_trigger where tgname in ('home_settings_bump_site_data_version',
    'polls_bump_site_data_version', 'poll_options_bump_site_data_version')) as triggers;

commit;
