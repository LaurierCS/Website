-- v2 step 14: what an event's own page shows.
--
--   buildings          the campus buildings events happen in: a short code ("BA") and its name. Directions are
--                      kept by hand for now and become columns here later
--   events.slug        the event's link name (lauriercs.org/events/<slug>), unique. Filled in from the title and
--                      year when an event arrives without one (the populate script, a CSV import, the dashboard)
--   events.building_code, events.room
--                      where an in-person event is; the old free-text `location` is copied into them below and
--                      stays until every event has them
--   events.format      in_person or online; an online event has no building or room
--   events.meeting_url the Zoom, Google Meet or Discord link of an online event
--   events.highlights  what to expect, from a fixed list: food, snacks, drinks, speaker_series
--   events.dress_code  optional, e.g. "Business casual"
--   events.primary_colour, events.secondary_colour
--                      the event's two colours (#rrggbb); empty uses the colours of its category
--   event_topics       "What they'll cover": a line of text and the name of a Lucide icon (empty = the default icon)
--   event_partners     the companies and groups an event is run with ("In collaboration with")
--   event_documents    each document is now a file or a link, with a kind (slides, recording, practice exam,
--                      Navigator, a form, a website, other)
--
-- Run once. Swap `commit` for `rollback` at the bottom for a dry run: every check below prints what would change.

begin;

-- Buildings ------------------------------------------------------------------------------------------------------

create table v2.buildings (
  code text primary key check (code ~ '^[A-Z]{1,6}$'),
  name text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

-- The buildings LCS events use today. ARTS and AC are stand-in codes until the club confirms the real ones.
insert into v2.buildings (code, name) values
  ('AC', 'Athletic Centre'),
  ('ARTS', 'Arts Building'),
  ('BA', 'Bricker Academic Building'),
  ('LH', 'Lazaridis Hall'),
  ('N', 'Science Building'),
  ('P', 'Peters Building'),
  ('SB', 'Schlegel Building');

-- Events ---------------------------------------------------------------------------------------------------------

alter table v2.events
  add column slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  add column building_code text references v2.buildings (code) on update cascade on delete restrict,
  add column room text check (room is null or length(trim(room)) between 1 and 40),
  add column format text not null default 'in_person' check (format in ('in_person', 'online')),
  add column meeting_url text check (meeting_url is null or meeting_url ~ '^https://'),
  add column highlights text[] not null default '{}'
    check (highlights <@ array['food', 'snacks', 'drinks', 'speaker_series']),
  add column dress_code text check (dress_code is null or length(trim(dress_code)) between 1 and 60),
  add column primary_colour text check (primary_colour ~ '^#[0-9a-f]{6}$'),
  add column secondary_colour text check (secondary_colour ~ '^#[0-9a-f]{6}$'),
  add constraint events_online_has_no_place check (format = 'in_person' or (building_code is null and room is null));

create index events_building_idx on v2.events (building_code);

-- A link name from the title and year ("LCS Spooktacular", 2026 -> "lcs-spooktacular-2026"), with -2, -3, ...
-- added when it's taken. Runs only when an event has no slug, so a name an exec chose is never changed.
create function v2.fill_event_slug()
  returns trigger
  language plpgsql
  set search_path = ''
as $$
declare
  base text;
  candidate text;
  n integer := 2;
begin
  if new.slug is not null then
    return new;
  end if;
  base := trim(both '-' from regexp_replace(lower(new.title), '[^a-z0-9]+', '-', 'g'));
  if base = '' then
    base := 'event';
  end if;
  base := base || '-' || extract(year from new.date)::text;
  candidate := base;
  while exists (select 1 from v2.events where slug = candidate and id <> new.id) loop
    candidate := base || '-' || n;
    n := n + 1;
  end loop;
  new.slug := candidate;
  return new;
end;
$$;

create trigger events_fill_slug before insert or update on v2.events
  for each row execute function v2.fill_event_slug();

-- Every existing event gets its link name (the trigger fills it in).
update v2.events set slug = null where slug is null;

-- Where existing events are: "BA201" becomes BA + 201 when BA is a building; a few written out by hand are
-- matched one by one. Anything else keeps only its old `location` text until an exec picks a building.
update v2.events as e
set building_code = m[1], room = m[2]
from (select id, regexp_match(location, '^([A-Z]{1,6})\s*([0-9].*)$') as m from v2.events) as parsed
where parsed.id = e.id and parsed.m is not null and exists (select 1 from v2.buildings where code = parsed.m[1]);

update v2.events set building_code = 'BA', room = '102' where location = 'Bricker 102';
update v2.events set building_code = 'LH', room = '3rd floor staircase' where location = '3rd Floor Laz Staircase';
update v2.events set building_code = 'AC', room = null where location = 'Athletic Centre';
update v2.events set building_code = 'ARTS', room = '1E1' where location = 'Arts 1E1';
update v2.events set format = 'online' where location = 'Discord';

-- What they'll cover --------------------------------------------------------------------------------------------

create table v2.event_topics (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references v2.events (id) on delete cascade,
  text text not null check (length(trim(text)) between 1 and 120),
  icon text check (icon is null or icon ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),  -- a Lucide icon name, e.g. chart-line
  sort_order integer not null default 0
);

create index event_topics_event_idx on v2.event_topics (event_id, sort_order);

-- In collaboration with -----------------------------------------------------------------------------------------

create table v2.event_partners (
  event_id uuid not null references v2.events (id) on delete cascade,
  company_id uuid not null references v2.companies (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (event_id, company_id)
);

create index event_partners_company_idx on v2.event_partners (company_id);

-- Documents: a file or a link, with a kind ---------------------------------------------------------------------

alter table v2.event_documents
  alter column path drop not null,
  add column url text check (url is null or url ~ '^https://'),
  add column kind text not null default 'other'
    check (kind in ('practice_exam', 'slides', 'recording', 'navigator', 'form', 'website', 'other')),
  add constraint event_documents_file_or_link check (num_nonnulls(path, url) = 1);

-- Access ---------------------------------------------------------------------------------------------------------
-- Same rules as the rest of v2: anyone reads, only admins insert, update and delete.

grant select on v2.buildings, v2.event_topics, v2.event_partners to anon, authenticated;
grant insert, update, delete on v2.buildings, v2.event_topics, v2.event_partners to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['buildings', 'event_topics', 'event_partners']
  loop
    execute format('alter table v2.%I enable row level security', t);
    execute format('create policy "Anyone reads" on v2.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "Admins insert" on v2.%I for insert to authenticated '
      'with check ((select public.is_admin()))', t);
    execute format('create policy "Admins update" on v2.%I for update to authenticated '
      'using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "Admins delete" on v2.%I for delete to authenticated '
      'using ((select public.is_admin()))', t);
  end loop;
end;
$$;

-- The site reads these with the events, so a change to any of them is a change to the events area.
create trigger buildings_bump_site_data_version after insert or update or delete or truncate on v2.buildings
  for each statement execute function v2.bump_site_data_version('events');
create trigger event_topics_bump_site_data_version after insert or update or delete or truncate on v2.event_topics
  for each statement execute function v2.bump_site_data_version('events');
create trigger event_partners_bump_site_data_version after insert or update or delete or truncate on v2.event_partners
  for each statement execute function v2.bump_site_data_version('events');

-- Check before committing: every event's link name and where it is now, then anything still without a building.
select date, title, slug, location, building_code, room, format from v2.events order by date;

select title, location from v2.events
where format = 'in_person' and building_code is null and location is not null
order by title;

commit;
