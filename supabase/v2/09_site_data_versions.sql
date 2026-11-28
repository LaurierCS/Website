-- v2 step 10: a version number for each area of v2 data the public site shows, so the site can keep what it read
-- and read an area again only once it has changed. The same idea as public.site_data_versions (which counts
-- changes to the old `public` tables), for the tables the new site reads:
--
--   events    v2.events (the calendar, the posters, Meet the Professionals' date, room and poster)
--   team      v2.team
--   speakers  v2.guests, v2.companies, v2.event_hosts
--   photos    v2.photos, v2.photo_guests
--
-- Any insert, update, delete or truncate on one of those tables adds 1 to its area's number, whoever makes it: the
-- admin, the Supabase dashboard or a script. A new area later is one row here and one trigger on its table.

begin;

create table v2.site_data_versions (
  area text primary key,
  version bigint not null default 0
);

insert into v2.site_data_versions (area) values ('events'), ('team'), ('speakers'), ('photos');

-- Anyone can read the numbers; they say only how many times an area has changed, nothing about what changed.
-- Nobody writes them through the API.
alter table v2.site_data_versions enable row level security;

create policy "Anyone reads" on v2.site_data_versions for select to anon, authenticated using (true);

grant select on v2.site_data_versions to anon, authenticated;
revoke insert, update, delete, truncate on v2.site_data_versions from anon, authenticated;

-- Runs once per statement, so a bulk change (a CSV import) is one new version, not one per row. It runs as its
-- owner because the admins who change the tables can't write this one. Only triggers call it.
create function v2.bump_site_data_version()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
begin
  update v2.site_data_versions set version = version + 1 where area = tg_argv[0];
  return null;
end;
$$;

revoke execute on function v2.bump_site_data_version() from public, anon, authenticated;

do $$
declare
  watched text[][] := array[
    ['events', 'events'],
    ['team', 'team'],
    ['guests', 'speakers'],
    ['companies', 'speakers'],
    ['event_hosts', 'speakers'],
    ['photos', 'photos'],
    ['photo_guests', 'photos']
  ];
  pair text[];
begin
  foreach pair slice 1 in array watched
  loop
    execute format(
      'create trigger %I after insert or update or delete or truncate on v2.%I '
      'for each statement execute function v2.bump_site_data_version(%L)',
      pair[1] || '_bump_site_data_version', pair[1], pair[2]);
  end loop;
end;
$$;

-- Check before committing: four areas at 0, and seven triggers.
select
  (select json_agg(v order by area) from v2.site_data_versions as v) as versions,
  (select count(*) from pg_trigger where tgname like '%_bump_site_data_version'
    and tgrelid::regclass::text like 'v2.%') as triggers;

commit;
