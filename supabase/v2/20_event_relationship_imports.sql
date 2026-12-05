-- v2 step 21: bulk imports for event hosts, related events, document metadata and photo guest tags.
-- Run once. Each RPC saves the whole file in one transaction under the caller's RLS policies.
-- A relationship list is replaced only when its parent has at least one row in the file.

begin;

create function v2.import_event_hosts(rows jsonb)
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
begin
  -- Enforce host rules even when the deployed table has no host check or uniqueness constraints.
  if exists (
    select 1
    from jsonb_populate_recordset(null::v2.event_hosts, rows) as r
    where num_nonnulls(r.team_id, r.guest_id) <> 1
  ) then
    raise exception 'Each host row must identify exactly one team member or guest.';
  end if;

  if exists (
    select 1
    from jsonb_populate_recordset(null::v2.event_hosts, rows) as r
    group by r.event_id, r.team_id, r.guest_id
    having count(*) > 1
  ) then
    raise exception 'Each host can appear only once per event.';
  end if;

  -- Lock parents in ID order so concurrent replacements for a parent run in sequence.
  perform p.id
  from v2.events as p
  where p.id in (select r.event_id from jsonb_populate_recordset(null::v2.event_hosts, rows) as r)
  order by p.id
  for no key update;

  delete from v2.event_hosts as existing
  using jsonb_populate_recordset(null::v2.event_hosts, rows) as r
  where existing.event_id = r.event_id;

  insert into v2.event_hosts (event_id, team_id, guest_id, sort_order)
  select r.event_id, r.team_id, r.guest_id, r.sort_order
  from jsonb_populate_recordset(null::v2.event_hosts, rows) as r;
end;
$$;

create function v2.import_event_related(rows jsonb)
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
begin
  if exists (
    select 1
    from jsonb_populate_recordset(null::v2.event_related, rows) as r
    where r.event_id = r.related_id
  ) then
    raise exception 'An event cannot be related to itself.';
  end if;

  -- Lock parents in ID order so concurrent replacements for a parent run in sequence.
  perform p.id
  from v2.events as p
  where p.id in (select r.event_id from jsonb_populate_recordset(null::v2.event_related, rows) as r)
  order by p.id
  for no key update;

  delete from v2.event_related as existing
  using jsonb_populate_recordset(null::v2.event_related, rows) as r
  where existing.event_id = r.event_id;

  insert into v2.event_related (event_id, related_id, sort_order)
  select r.event_id, r.related_id, r.sort_order
  from jsonb_populate_recordset(null::v2.event_related, rows) as r;
end;
$$;

create function v2.import_photo_guests(rows jsonb)
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
begin
  -- Lock parents in ID order so concurrent replacements for a parent run in sequence.
  perform p.id
  from v2.photos as p
  where p.id in (select r.photo_id from jsonb_populate_recordset(null::v2.photo_guests, rows) as r)
  order by p.id
  for no key update;

  delete from v2.photo_guests as existing
  using jsonb_populate_recordset(null::v2.photo_guests, rows) as r
  where existing.photo_id = r.photo_id;

  insert into v2.photo_guests (photo_id, guest_id, sort_order)
  select r.photo_id, r.guest_id, r.sort_order
  from jsonb_populate_recordset(null::v2.photo_guests, rows) as r;
end;
$$;

create function v2.import_event_documents(changed_rows jsonb)
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
declare
  updated integer;
begin
  update v2.event_documents as d
  set title = r.title, sort_order = r.sort_order
  from jsonb_populate_recordset(null::v2.event_documents, changed_rows) as r
  where d.id = r.id;

  -- Missing IDs, duplicate IDs and writes refused by RLS all lower the update count.
  get diagnostics updated = row_count;
  if updated <> jsonb_array_length(changed_rows) then
    raise exception 'Only % of % changed documents could be saved.', updated, jsonb_array_length(changed_rows);
  end if;
end;
$$;

revoke execute on function
  v2.import_event_hosts(jsonb), v2.import_event_related(jsonb),
  v2.import_event_documents(jsonb), v2.import_photo_guests(jsonb)
  from public, anon, service_role;
grant execute on function
  v2.import_event_hosts(jsonb), v2.import_event_related(jsonb),
  v2.import_event_documents(jsonb), v2.import_photo_guests(jsonb)
  to authenticated;

commit;
