-- v2 step 11: what the admin's photo library needs to lay out and crop photos of any shape.
--
--   width, height     the uploaded file's size in pixels, so a page can lay a photo out at its real shape before
--                     the file has loaded
--   focus_x, focus_y  the part of the photo that matters, from 0 to 1 across and down from the top-left corner.
--                     A spot with a fixed shape (a card, a thumbnail) crops around it; galleries show the whole photo
--
-- v2.photos is empty when this runs, because the admin adds the first photos, so the sizes can be required straight
-- away. Run once; 99_rollback.sql undoes it with the rest of v2.

begin;

alter table v2.photos
  add column width integer not null check (width > 0),
  add column height integer not null check (height > 0),
  add column focus_x real not null default 0.5 check (focus_x between 0 and 1),
  add column focus_y real not null default 0.5 check (focus_y between 0 and 1);

-- Check before committing: the four new columns, all required, the focus starting in the middle.
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'v2' and table_name = 'photos'
  and column_name in ('width', 'height', 'focus_x', 'focus_y')
order by ordinal_position;

commit;
