# Supabase v2: the database for the redesigned site

This folder documents the database the Astro redesign (`apps/site`, issue #200) reads from. The scripts were
applied to LCS-Site in order; the live database is the source of truth for its current schema.

v2 lives in its own Postgres schema, `v2`, inside the same Supabase project. The current tables in `public`
(`events`, `team`, `admins`) and the current buckets (`events-images`, `team-images`) are never changed, so the
live site and the current admin keep working while the new site is built. The admin moves over to v2 later.

## Why

The current `events` table is one picture and a blurb. The redesign needs more:

| Feature on the new site | What it needs in the database |
| --- | --- |
| Calendar, upcoming and past events | A real `start_time` / `end_time` instead of text like `"7:30 PM - 9:00 PM"` |
| Archive filters, What We Host | `events.category`: `review`, `social`, `career`, `workshop`, `hackathon`, `meet_the_pros` |
| Event posters and photo galleries | `events.poster_path` for the poster; `photos` for the gallery |
| Slides, review packages and other files on an event | `event_documents` plus files in storage (all public) |
| Who's running an event, on or off the team | `event_hosts`, each a team member **or** a guest; `guests` for people outside LCS |
| Similar past events on an event page | `event_related`, hand-picked in the admin |
| The stream and its recording in the YouTube section | `events.stream_url` |
| Meet the Team grouped by department | `team` as today |

Decided against: a `series` table. Category covers "what kind of event" and hand-picked related events cover
"see also", so series would overlap with both. Hack to the Future is an event with category `hackathon`; its
recap page stays separate and isn't in the database for now. YouTube videos come from the channel feed.

## Diagrams

```mermaid
erDiagram
  events ||--o{ event_documents : "has documents"
  events ||--o{ event_hosts : "hosted by"
  events ||--o{ event_topics : "has topics"
  events ||--o{ event_partners : "has partners"
  events o|--o{ photos : "groups photos"
  buildings o|--o{ events : "is the place for"
  team |o--o{ event_hosts : "is a team host"
  guests |o--o{ event_hosts : "is a guest host"
  companies o|--o{ guests : "employs"
  companies ||--o{ event_partners : "partners"
  guests ||--o{ photo_guests : "appears in"
  photos ||--o{ photo_guests : "shows"
  events ||--o{ event_related : "lists as similar"
  events ||--o{ event_related : "is listed by"
  events ||--o| event_checkin : "has check-in settings"
  events ||--o{ event_attendance : "was attended by"
  event_attendance ||--o| event_feedback : "has feedback"
  events ||--o{ event_feedback : "has feedback"

  events {
    uuid id PK
    text title
    text description "nullable"
    date date
    time start_time "null = TBD"
    time end_time "nullable"
    text category "review | social | career | workshop | hackathon | meet_the_pros"
    text stream_url "nullable"
    timestamptz created_at
    text poster_path "nullable; event-media path"
    text slug UK "nullable"
    text building_code FK "nullable"
    text room "nullable"
    text format "in_person | online"
    text meeting_url "nullable"
    text_array highlights "food | snacks | drinks | speaker_series"
    text dress_code "nullable"
    text primary_colour "nullable"
    text secondary_colour "nullable"
  }
  buildings {
    text code PK
    text name
    timestamptz created_at
  }
  photos {
    uuid id PK
    text path UK "event-photos path"
    text alt "nullable"
    uuid event_id FK "nullable"
    boolean is_team_photo
    int sort_order
    timestamptz created_at
    int width
    int height
    real focus_x "0..1"
    real focus_y "0..1"
    int team_sort_order
    boolean on_event_page
  }
  photo_guests {
    uuid photo_id PK, FK
    uuid guest_id PK, FK
    int sort_order
  }
  companies {
    uuid id PK
    text name UK
    text colour
    text logo_path "nullable; company-logos path"
    timestamptz created_at
    text card_logo_path "nullable; company-logos path"
    text link "nullable"
  }
  event_documents {
    uuid id PK
    uuid event_id FK
    text title
    text path UK "nullable; event-media path"
    int sort_order
    timestamptz created_at
    text url "nullable"
    text kind "practice_exam | slides | recording | navigator | form | website | other"
  }
  event_hosts {
    uuid id PK
    uuid event_id FK
    uuid team_id FK, UK "nullable; exactly one person"
    uuid guest_id FK, UK "nullable; exactly one person"
    int sort_order
  }
  event_topics {
    uuid id PK
    uuid event_id FK
    text text
    text icon "nullable"
    int sort_order
  }
  event_partners {
    uuid event_id PK, FK
    uuid company_id PK, FK
    int sort_order
  }
  guests {
    uuid id PK
    text name
    text title "nullable"
    text picture_path "nullable; guest-photos path"
    text link_url "nullable"
    timestamptz created_at
    uuid company_id FK "nullable"
  }
  event_related {
    uuid event_id PK, FK
    uuid related_id PK, FK "must differ from event_id"
    int sort_order
  }
  team {
    uuid id PK
    text name
    text role "nullable"
    text department "one of the 7"
    text picture_path "nullable; team-images: file"
    text github_url "nullable"
    text linkedin_url "nullable"
    boolean is_public
    timestamptz created_at
  }
  event_checkin {
    uuid event_id PK, FK
    boolean enabled
    text code "nullable; 4 letters, no I, L or O; admins only"
    text form_url "nullable; https://"
  }
  event_attendance {
    uuid id PK
    uuid event_id FK, UK "one row per email"
    text first_name
    text last_name
    text email UK "Laurier email"
    jsonb answers
    text source "qr | typed | manual | import"
    text added_by "nullable; manual only"
    text feedback_key_hash UK "nullable; site check-ins only; never readable by admins"
    timestamptz created_at
  }
  event_feedback {
    uuid attendance_id PK, FK
    uuid event_id FK
    numeric rating "0.5 to 5, in halves"
    text comment "nullable; 1 to 1,000 characters"
    timestamptz created_at
    timestamptz updated_at
  }
  site_data_versions {
    text area PK
    bigint version
  }
```

```mermaid
flowchart LR
  classDef v2 fill:#e7f5ef,stroke:#16794a,color:#113321
  classDef legacy fill:#fff2dc,stroke:#a45c00,color:#512d00,stroke-dasharray: 5 5
  classDef shared fill:#fff8d6,stroke:#8a6500,color:#4d3900,stroke-dasharray: 5 5

  media["event-media<br/>public · 20 MiB<br/>JPEG, PNG, WebP, GIF, AVIF, PDF, PowerPoint"]
  photos["event-photos<br/>public · 20 MiB<br/>JPEG, PNG, WebP, AVIF"]
  guests["guest-photos<br/>public · 5 MiB<br/>JPEG, PNG, WebP, AVIF"]
  logos["company-logos<br/>public · 2 MiB<br/>PNG, JPEG, WebP, AVIF"]
  team["team-images<br/>public · no limit<br/>PNG, JPEG, WebP, GIF<br/>shared v1 / v2"]
  old["events-images<br/>public · no limit<br/>PNG, JPEG, WebP, GIF<br/>v1 / old site"]

  poster["v2.events.poster_path"] -->|"event_id/photos/uuid.ext"| media
  document["v2.event_documents.path"] -->|"event_id/docs/uuid.ext"| media
  photo["v2.photos.path"] -->|"uuid.ext (root)"| photos
  guest_picture["v2.guests.picture_path"] -->|"uuid.ext (root)"| guests
  logo["v2.companies.logo_path"] -->|"uuid.ext (root)"| logos
  card_logo["v2.companies.card_logo_path"] -->|"uuid.ext (root)"| logos
  team_picture["v2.team.picture_path"] -->|"uuid.ext (root)"| team
  v1_events["public.events.picture_url"] -->|"legacy root objects"| old
  v1_team["public.team.picture_url"] -->|"legacy root objects"| team

  class media,photos,guests,logos v2
  class old legacy
  class team shared
```

Built from the live database on 2026-11-30. Update both diagrams in any PR that changes the v2 schema or a bucket.

## How the pieces fit

- **An event** owns its photos, documents, hosts and related-event picks. Deleting an event deletes all of those
  (`on delete cascade`). It doesn't delete the team members, guests or other events they pointed at.
- **Poster:** `events.poster_path` points to the event's card image in `event-media`. Gallery photos are separate
  rows in `photos` and live in `event-photos`.
- **Hosts:** a check constraint makes every `event_hosts` row point at exactly one person, a team member or a
  guest. The same person can't be added to the same event twice. Removing a member or guest takes them off
  their events. A team member who isn't public (`is_public = false`) is hidden from the public by the team read
  rule, so they don't show as a host either.
- **Guests** are reusable: a speaker who comes back next term is the same row, linked to both events.
- **Similar past events** are one-way picks: A listing B doesn't make B list A. An event can't list itself.
- **Paths, not URLs:** tables store the path inside a bucket. The site builds the URL with
  `supabase.storage.from(bucket).getPublicUrl(path)`, so a bucket or domain change never means rewriting rows.

### Access (same as phase 1)

Anyone can read everything in v2 except unpublished team members. Only admins (`public.is_admin()`, the same
check the current admin uses) can insert, update or delete. Nobody can truncate through the API.

## Moving the data

| Today (`public`) | v2 |
| --- | --- |
| `events.id`, `title`, `description`, `date`, `created_at` | Same, same ids |
| `events.location` | Not copied; each event gets a building and room (or goes online) in the admin |
| `events.kind` | `category`, plus a few events placed by hand (see `03_populate.sql`). Re-runs keep whatever the admin set |
| `events.time` (text) | `start_time` and `end_time`. `"7:30PM"`, `"7:30 PM"` and `"7:30 PM - 9:00 PM"` are read; anything else (like `"TBD"`) becomes null and is listed by `05_verify.sql` |
| `events.picture_url` (full URL in `events-images`) | `events.poster_path`; the file is copied to `event-media/<event_id>/photos/` |
| `team.*` | Same, same ids; `role` drops the department ("VP of Marketing" becomes "VP"); `picture_url` becomes `picture_path` (the file stays in `team-images`); blank links become null |
| (new) | `will_stream` starts as false; hosts, documents and related events start empty; set them in the admin |

## Running it

Run in the Supabase SQL editor (or `psql`), in order. Each step can be checked before the next. Each file's
header names its step in this table, which runs one ahead of the file's number from step 7 on, because step 6 is
done in the dashboard (`16_drop_event_photos.sql` is step 17).

| Step | File | What it does | Changes `public`? |
| --- | --- | --- | --- |
| 1 | `01_schema.sql` | Creates the `v2` schema, its tables, indexes and access rules | No |
| 2 | `02_storage.sql` | Creates the `event-media` and `guest-photos` buckets and their write rules | No |
| 3 | `03_populate.sql` | Copies events and team from `public` into `v2`, including `poster_path`; safe to re-run | No (reads only) |
| 4 | `04_copy_event_photos.mjs` | Historical one-time helper to copy event poster files into `event-media`; `--dry-run` first | No (copies only) |
| 5 | `05_verify.sql` | Read-only: row counts, unreadable times, rows deleted since, poster files not copied yet | No |
| 6 | Dashboard | Integrations → Data API → Settings → Exposed schemas: add `v2`, so the site can call `supabase.schema('v2')` with the same publishable key | No |
| 7 | `06_categories_and_roles.sql` | Only for a database set up before 2026-11-25: new category list, shorter roles | No |
| 8 | `07_companies_photos_posters.sql` | Adds `companies`, `guests.company_id`, `photos`, `photo_guests`, and backfills empty `events.poster_path` values from old covers; adds the `event-photos` and `company-logos` buckets | No |
| 9 | `08_fall_2026_speakers.sql` | The Fall 2026 Meet the Professionals speakers and their companies, as the event's hosts (upload their headshots and logos first) | No |
| 10 | `09_site_data_versions.sql` | `v2.site_data_versions`: a version number per area (events, team, speakers, photos) that goes up on any change to its tables, so the site reads an area again only once it has changed | No |
| 11 | `10_photo_library.sql` | Each photo's size in pixels and its focus point, so photos of any shape can be laid out before they load and cropped around what matters (run while `photos` is still empty) | No |
| 12 | `11_photo_order.sql` | `photos.team_sort_order`, and functions that save a new order in one go for an event's gallery, the team credits and a speaker's photos | No |
| 13 | `12_company_card_logo.sql` | `companies.card_logo_path`: each company's logo framed wide for the back of a speaker's card (`logo_path` stays the round one for their face); empty means the card uses `logo_path` | No |
| 14 | `13_event_details.sql` | What an event's page shows: `buildings` (code and name), and on events a unique link name (`slug`, filled in from the title and year when missing), building and room (copied from `location`), in person or online with a meeting link, highlights (food, snacks, drinks, speaker series), dress code and two colours; `event_topics` ("What they'll cover", with Lucide icon names), `event_partners` ("In collaboration with") and documents that are a file or a link, with a kind | No |
| 15 | `14_drop_will_stream.sql` | Drops `events.will_stream`: an event is streamed when it has a `stream_url`. Stops if an event is marked streamed with no link | No |
| 16 | `15_photos_on_event_page.sql` | `photos.on_event_page`: the photos an exec picks for their event's page (off until picked), with an index for reading them in order | No |
| 17 | `16_drop_event_photos.sql` | Checked every old cover against `events.poster_path`, confirmed no non-cover rows remained, then dropped the obsolete table on 2026-11-30 | No |
| 18 | `17_company_links.sql` | `companies.link`: a company's own page (Instagram, Linktree, website), opened from its chip in "In collaboration with"; empty means the chip isn't a link. Already applied on the live project; safe to run again | No |
| 19 | `18_csv_imports.sql` | `import_events`, `import_team`, `import_guests` and `import_companies`: the admin's CSV imports, each saved all or nothing as the person importing (so the access rules still decide). Files are never touched | No |
| 20 | `19_drop_event_location.sql` | Drops the old free-text `events.location` once the admin and site that don't read it are deployed. Stops if an in-person event has only that text and no building | No |
| 21 | `20_event_relationship_imports.sql` | Adds atomic CSV imports for event hosts, related events, document metadata and photo guest tags | No |
| 22 | `21_event_checkin.sql` | Event check-in: `event_checkin` (on or off, the code, an optional Google Form) and `event_attendance` (who came), both admins only; `checkin_window`, `checkin_event` and `import_attendance`; live updates for attendance | No |
| 23 | `22_checkin_function.sql` | What the `checkin` Edge Function runs: `checkin_status`, `checkin_submit` and the rate-limit counts in `checkin_attempts` (hashed IPs only). Only the service role can call them, and it gets no rights on any table | No |
| 24 | `23_checkin_status_slug.sql` | `checkin_status` also returns the event's `slug`, so the check-in page can link to the next event's page | No |
| 25 | `24_home_page.sql` | The home page's live desktop: `home_settings` (drawing on or off, the sticky note's lines, the room poster in the new `site-media` bucket), `polls` and `poll_options` (vote counts, one poll open at a time) and `doodle_strokes`. Anyone reads them, live; votes and strokes are only saved by the `hero` Edge Function (`hero_vote`, `hero_draw`, rate limits in `hero_attempts`), and admins change polls and clear the board through `start_poll`, `close_poll`, `undo_recent_strokes` and `clear_board` | No |
| 26 | `25_event_feedback.sql` | Feedback keys on site check-ins, one named response per person, the open window, and service-role functions to read and save it; admins can read responses live | No |
| undo | `99_rollback.sql` | Drops `v2` and the new bucket rules (empty and delete its buckets in the dashboard) | No |

Until the new site goes live, the current admin still writes to `public`. **Re-run steps 3 to 5 right before
launch** to bring v2 up to date. Re-running updates existing rows from `public` but never overwrites
v2-only fields (category, streaming, hosts, documents, related events, extra photos, and from step 14 the link
name, building, room, format, highlights, colours, topics and partners). A newly copied event gets its link name
from the title and year; its building and room stay empty until an exec picks them, and the site shows "Location
TBA" until then. Events deleted from
`public` aren't deleted from v2 automatically; `05_verify.sql` lists them.

Once it's been reviewed and applied, the SQL files can be turned into dated files in `migrations/` so the
migration history matches what's live.

These scripts were tested on a local Postgres 17 with stand-ins for `storage` and `public.is_admin()`: a run
from scratch, a second populate run (no duplicates), the host check rejecting a row with no person, and the
rollback leaving `public` as it was.

## Event relationship imports

Run [step 21](20_event_relationship_imports.sql) once in the target project's SQL editor, then follow the
[admin database type instructions](../../apps/admin/README.md#database-types) to regenerate the types.
The script adds four functions. Installing them does not modify existing event or photo data.

| Function | What a successful call saves |
| --- | --- |
| `v2.import_event_hosts(rows)` | Replaces the host list for each event in the file |
| `v2.import_event_related(rows)` | Replaces the related-event list for each event in the file |
| `v2.import_event_documents(changed_rows)` | Updates the title and sort order of existing documents by ID |
| `v2.import_photo_guests(rows)` | Replaces the guest list for each photo in the file |

The functions take JSON arrays from the admin CSV code and use the caller's existing write permissions.
Omitted events and photos keep their lists. An empty array leaves all lists as they are. A failed row rolls
back the entire call. Document files and links stay as they are, and there is no new upload screen.

After deployment, use a test event and an authenticated admin session to replace its hosts. Verify that
only that event's host list changes. Then send a valid change and a row with a nonexistent guest ID in
the same call and verify that both host lists match their values before the call.

## Event check-in

[Step 22](21_event_checkin.sql) adds check-in. Students check in at lauriercs.org/checkin with a 4-letter code
the team shows at the event, and the team sees who came on the event's Check-in tab.

- **The code is secret.** An event's check-in settings are in `event_checkin`, not on `events`, because
  everyone can read `events`. Only admins can read or change `event_checkin` and `event_attendance`. Students
  never touch either table: the `checkin` Edge Function checks the code and saves their check-in with its own key.
- **When it's open:** `checkin_window(event)` is from 15 minutes before the start until the end, or 3 hours after
  the start when there is no end time, in Toronto time, and empty when there is no start time. It is the only
  place this rule lives; the admin reads it as a field on the event.
- **`checkin_event()`** returns the event whose window is open now, otherwise the next one coming up, and never
  the code.
- **`import_attendance(event_id, rows)`** adds people from a CSV, skips anyone already on the list, and saves all
  of the file or none of it.
- **One check-in per person per event:** `event_attendance` is unique on the event and email.
- Attendance is kept, never edited: a mistake is removed and added again.

After applying it, regenerate the admin's database types.

[Step 23](22_checkin_function.sql) is what the `checkin` Edge Function needs. The function signs in with the
service role key, which can't see `v2` at all; instead of opening the tables to it, it may run four functions
and nothing else. They run as their owner, so visitors with the anon key can't call them and skip the rate limits.

- **`checkin_status()`** is `checkin_event()` without the event's id, plus what the page's guest list shows: the
  event's day and place, and how many are on its list (a count, never who).
- **`checkin_submit(code, first_name, last_name, email, source)`** checks someone in to the event whose check-in
  is open and on, if the code is its code, ignoring case. It answers `closed`, `wrong_code`, `redirect` (with the
  event's Google Form; nothing is saved), `already` or `saved`. `source` is `qr` or `typed`. With `saved` and
  `already` comes their line on the list (1 for the first in, the same if they come back) and when they got on it.
- **`checkin_recent_attempts(ip_hash)`** and **`checkin_record_attempt(ip_hash, kind)`** count tries per IP over
  the last 10 minutes, for the function's limits (10 wrong codes, 30 tries). Only an HMAC of the IP is stored, and
  rows older than 10 minutes are deleted as new tries come in.

[Step 24](23_checkin_status_slug.sql) adds the event's `slug` to `checkin_status()`, so while check-in is closed
the page can link to the next event. The function is dropped and made again (Postgres can't add a column to what
a function returns), with the same rights: only the service role may run it.

[Step 26](25_event_feedback.sql) adds a private feedback key to site check-ins and lets the service role read or
save one named response per person. `feedback_window()` is the only place that sets the opening and closing times;
admins can read responses and watch them update live. Review and run the dry-run checks in the PR before applying
the step, then confirm that the Check-in tab still updates live.

## Later

- Moving the admin to v2, then retiring `public.events`, `public.team` and `events-images`.
