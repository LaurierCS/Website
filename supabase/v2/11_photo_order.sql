-- v2 step 12: the orders execs set by dragging photos in the admin.
--
--   photos.sort_order          an event's gallery (already there)
--   photos.team_sort_order     the team photos beside the credits on the home page (new)
--   photo_guests.sort_order    one speaker's photos (already there); their first is on the Meet the Professionals
--                              spotlight
--
-- 0 means "not put in order yet": the admin and the site show those after the ordered ones, oldest first, so a new
-- upload joins the end. Each function below saves one whole new order in a single statement, so the order either
-- all saves or none of it does. They run as the person calling them, so row-level security still decides who may
-- change photos: for anyone but an admin nothing is updated, and the function says so.

begin;

alter table v2.photos add column team_sort_order integer not null default 0;

-- The photos of one event, in their new gallery order. Photos not in that event aren't touched.
create function v2.reorder_event_photos(for_event uuid, photo_ids uuid[])
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
declare
  changed integer;
begin
  update v2.photos as p
  set sort_order = o.place
  from unnest(photo_ids) with ordinality as o(id, place)
  where p.id = o.id and p.event_id = for_event;
  get diagnostics changed = row_count;
  if changed <> cardinality(photo_ids) then
    raise exception 'Only % of the % photos could be put in order.', changed, cardinality(photo_ids);
  end if;
end;
$$;

-- The team photos, in the order the credits show them.
create function v2.reorder_team_photos(photo_ids uuid[])
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
declare
  changed integer;
begin
  update v2.photos as p
  set team_sort_order = o.place
  from unnest(photo_ids) with ordinality as o(id, place)
  where p.id = o.id and p.is_team_photo;
  get diagnostics changed = row_count;
  if changed <> cardinality(photo_ids) then
    raise exception 'Only % of the % photos could be put in order.', changed, cardinality(photo_ids);
  end if;
end;
$$;

-- One speaker's photos, in their new order. Only photos they're tagged in can be ordered.
create function v2.reorder_guest_photos(for_guest uuid, photo_ids uuid[])
  returns void
  language plpgsql
  security invoker
  set search_path = ''
as $$
declare
  changed integer;
begin
  update v2.photo_guests as pg
  set sort_order = o.place
  from unnest(photo_ids) with ordinality as o(id, place)
  where pg.photo_id = o.id and pg.guest_id = for_guest;
  get diagnostics changed = row_count;
  if changed <> cardinality(photo_ids) then
    raise exception 'Only % of the % photos could be put in order.', changed, cardinality(photo_ids);
  end if;
end;
$$;

revoke execute on function v2.reorder_event_photos(uuid, uuid[]) from public, anon;
revoke execute on function v2.reorder_team_photos(uuid[]) from public, anon;
revoke execute on function v2.reorder_guest_photos(uuid, uuid[]) from public, anon;
grant execute on function v2.reorder_event_photos(uuid, uuid[]) to authenticated;
grant execute on function v2.reorder_team_photos(uuid[]) to authenticated;
grant execute on function v2.reorder_guest_photos(uuid, uuid[]) to authenticated;

-- Check before committing: the new column, and the three functions callable by signed-in people only.
select
  (select column_default from information_schema.columns
    where table_schema = 'v2' and table_name = 'photos' and column_name = 'team_sort_order') as team_sort_order_default,
  (select json_agg(json_build_object('function', p.proname,
      'authenticated', has_function_privilege('authenticated', p.oid, 'execute'),
      'anon', has_function_privilege('anon', p.oid, 'execute')) order by p.proname)
    from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'v2' and p.proname like 'reorder_%') as functions;

commit;
