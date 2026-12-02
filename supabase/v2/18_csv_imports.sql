-- v2 step 19: saving a CSV import from the admin in one go, for events, the team, guests and companies. Each
-- function saves every new row and every changed row, or none of them: a function runs as one transaction, so an
-- error anywhere in it (a refused insert, a changed row that no longer exists, a category the table doesn't accept)
-- undoes everything it did.
--
-- They run as the person calling them (security invoker), so the row-level security policies still decide: an
-- admin's import goes through, anyone else's insert is refused and their updates match no rows. Files are never
-- touched (posters, headshots, logos); a CSV has no file columns.
--
-- Each takes two JSON arrays of rows named like the table's columns: `new_rows` are inserted first, then
-- `changed_rows` update the rows with their `id`. Rows missing from the file are left alone, never deleted.
--
-- Run once. Swap `commit` for `rollback` at the bottom for a dry run.

begin;

create function v2.import_events(new_rows jsonb, changed_rows jsonb)
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
declare
  updated integer;
begin
  -- Reading the rows as v2.events gives each column its real type (a date stays a date, highlights a text array).
  -- A new row with no slug gets one from the title and year (events_fill_slug).
  insert into v2.events (
    title, date, description, category, slug, start_time, end_time, format, building_code, room, meeting_url,
    stream_url, highlights, dress_code, primary_colour, secondary_colour
  )
  select
    r.title, r.date, r.description, r.category, r.slug, r.start_time, r.end_time, r.format, r.building_code, r.room,
    r.meeting_url, r.stream_url, coalesce(r.highlights, '{}'), r.dress_code, r.primary_colour, r.secondary_colour
  from jsonb_populate_recordset(null::v2.events, new_rows) as r;

  update v2.events as e
  set title = r.title, date = r.date, description = r.description, category = r.category, slug = r.slug,
      start_time = r.start_time, end_time = r.end_time, format = r.format, building_code = r.building_code,
      room = r.room, meeting_url = r.meeting_url, stream_url = r.stream_url,
      highlights = coalesce(r.highlights, '{}'), dress_code = r.dress_code, primary_colour = r.primary_colour,
      secondary_colour = r.secondary_colour
  from jsonb_populate_recordset(null::v2.events, changed_rows) as r
  where e.id = r.id;

  -- Row-level security refuses an update by changing nothing, the same as an id that is gone, so count the rows.
  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(changed_rows) then
    raise exception 'Only % of % changed events could be saved.', updated, jsonb_array_length(changed_rows);
  end if;
end;
$$;

create function v2.import_team(new_rows jsonb, changed_rows jsonb)
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
declare
  updated integer;
begin
  insert into v2.team (name, role, department, is_public, github_url, linkedin_url)
  select r.name, r.role, r.department, coalesce(r.is_public, false), r.github_url, r.linkedin_url
  from jsonb_populate_recordset(null::v2.team, new_rows) as r;

  update v2.team as t
  set name = r.name, role = r.role, department = r.department, is_public = coalesce(r.is_public, false),
      github_url = r.github_url, linkedin_url = r.linkedin_url
  from jsonb_populate_recordset(null::v2.team, changed_rows) as r
  where t.id = r.id;

  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(changed_rows) then
    raise exception 'Only % of % changed team members could be saved.', updated, jsonb_array_length(changed_rows);
  end if;
end;
$$;

create function v2.import_guests(new_rows jsonb, changed_rows jsonb)
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
declare
  updated integer;
begin
  insert into v2.guests (name, title, company_id, link_url)
  select r.name, r.title, r.company_id, r.link_url
  from jsonb_populate_recordset(null::v2.guests, new_rows) as r;

  update v2.guests as g
  set name = r.name, title = r.title, company_id = r.company_id, link_url = r.link_url
  from jsonb_populate_recordset(null::v2.guests, changed_rows) as r
  where g.id = r.id;

  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(changed_rows) then
    raise exception 'Only % of % changed guests could be saved.', updated, jsonb_array_length(changed_rows);
  end if;
end;
$$;

create function v2.import_companies(new_rows jsonb, changed_rows jsonb)
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
declare
  updated integer;
begin
  insert into v2.companies (name, colour, link)
  select r.name, r.colour, r.link
  from jsonb_populate_recordset(null::v2.companies, new_rows) as r;

  update v2.companies as c
  set name = r.name, colour = r.colour, link = r.link
  from jsonb_populate_recordset(null::v2.companies, changed_rows) as r
  where c.id = r.id;

  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(changed_rows) then
    raise exception 'Only % of % changed companies could be saved.', updated, jsonb_array_length(changed_rows);
  end if;
end;
$$;

-- Supabase lets every API role run new functions by default. Only signed-in people may call these; the policies
-- then decide whether what they send is saved.
revoke execute on function
  v2.import_events(jsonb, jsonb), v2.import_team(jsonb, jsonb), v2.import_guests(jsonb, jsonb),
  v2.import_companies(jsonb, jsonb)
  from public, anon;
grant execute on function
  v2.import_events(jsonb, jsonb), v2.import_team(jsonb, jsonb), v2.import_guests(jsonb, jsonb),
  v2.import_companies(jsonb, jsonb)
  to authenticated;

commit;
