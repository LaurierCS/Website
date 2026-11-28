-- v2 step 13: a second logo for each company, framed for the back of a speaker's card.
--
--   card_logo_path   path in the company-logos bucket of the logo framed wide (3:1) for the white pill on the back
--                    of a speaker's card. logo_path stays the logo framed round for a speaker's face. Empty means
--                    the card uses logo_path, so nothing changes until a card logo is added
--
-- Adding an empty column changes no rows. Run once; 99_rollback.sql undoes it with the rest of v2.

begin;

alter table v2.companies add column card_logo_path text;

-- Check before committing: the new column, empty for every company.
select name, logo_path, card_logo_path from v2.companies order by name;

commit;
