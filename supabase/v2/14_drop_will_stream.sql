-- v2 step 15: an event is streamed when it has a stream link, so `will_stream` goes.
--
-- Nothing reads it any more: the admin and the site both go by `stream_url`. No event has it set, so nothing is
-- lost; the check below stops the run if one does.
--
-- Run once. Swap `commit` for `rollback` at the bottom for a dry run.

begin;

-- Dropping a column needs the events table to itself. Give up after a few seconds rather than wait behind the
-- site's and the admin's reads; run it again a moment later.
set local lock_timeout = '5s';

do $$
begin
  if exists (select 1 from v2.events where will_stream and stream_url is null) then
    raise exception 'An event is marked as streamed but has no stream link. Add its link in the admin first.';
  end if;
end;
$$;

alter table v2.events drop column will_stream;

commit;
