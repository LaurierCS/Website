-- v2 step 18: a link for each company, like a club's Instagram or Linktree. On an event's page, clicking a partner
-- in "In collaboration with" opens it. Empty means the partner's chip isn't a link.
--
-- Already applied on the live project; safe to run again, since the column is only added where it's missing.
-- Swap `commit` for `rollback` at the bottom for a dry run.

begin;

-- Adding a column needs the companies table to itself. Give up after a few seconds rather than wait behind the
-- site's and the admin's reads; run it again a moment later.
set local lock_timeout = '5s';

alter table v2.companies
  add column if not exists link text check (link is null or link ~ '^https://[^\s]+$');

commit;
