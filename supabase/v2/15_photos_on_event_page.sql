-- v2 step 16: which photos an event's page shows. Not every photo uploaded for an event belongs on its page, so an
-- exec picks them in the admin; until then a photo shows nowhere on the event's page.
--
-- Run once. Swap `commit` for `rollback` at the bottom for a dry run.

begin;

-- Adding a column needs the photos table to itself. Give up after a few seconds rather than wait behind the
-- site's and the admin's reads; run it again a moment later.
set local lock_timeout = '5s';

alter table v2.photos add column on_event_page boolean not null default false;

-- The event's page reads only these, in their order.
create index photos_event_page_idx on v2.photos (event_id, sort_order) where on_event_page;

commit;
