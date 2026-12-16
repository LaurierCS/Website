# Supabase

Database migrations and Edge Functions for the LCS project. Every change is reviewed before it is applied to
the hosted project (`docs/redesign.md`).

| Path | What |
| --- | --- |
| `migrations/20261118120000_admin_access.sql` | `public.admins` (who may use the admin dashboard) and `public.is_admin()` for RLS |
| `migrations/20261118151500_admin_access_grants.sql` | Table privileges for `public.admins` |
| `migrations/20261118170000_admin_read_events_team.sql` | Signed-in users (the admin) can read `events` and `team` |
| `migrations/20261119090000_admin_write_rules.sql` | Only admins insert, update and delete `events` and `team`; the public reads events and published team members |
| `migrations/20261119100000_admin_image_uploads.sql` | Only admins upload, replace and delete photos in `events-images` and `team-images`; both stay public to view |
| `migrations/20261119150000_admin_revoke_truncate.sql` | Takes TRUNCATE (which skips RLS) away from the API roles on `public.admins` |
| `migrations/20261121090000_team_department_required.sql` | Every team member must have one of the seven departments |
| `migrations/20261121200000_site_data_versions.sql` | A version number per area (`events`, `team`) that goes up on every change, read by the public site to keep its cache current and pushed to open tabs through Realtime |
| `migrations/20261122120000_csv_import_functions.sql` | `import_events` and `import_team`: the admin's CSV import saves every new and changed row, or none of them, under the same row-level security as any other write |
| `v2/` | The planned schema for the redesigned site, with its data move and storage. Not applied yet; see `v2/README.md` |
| `functions/verify-member/` | Checks a signed-in person is in the LCS Discord server or LCS Notion workspace, and records it. A missing secret answers 503 and logs `verify-member.misconfigured` |
| `functions/checkin/` | Checks whether check-in is open, saves check-ins and gives each new one a feedback key, and reads or saves feedback. Needs v2 step 26. A missing secret answers 503 and logs `checkin.misconfigured` |
| `functions/hero/` | What visitors do on the home page's hero: a vote in the open poll, and strokes on the Paint board, limited per IP. Needs v2 step 25. A missing secret answers 503 and logs `hero.misconfigured` |
| `functions/_shared/` | What the functions share: calling `v2` database functions, CORS for the site, and hashing visitors' IPs |

Setting up auth, deploying the functions (always with `--no-verify-jwt`) and the secrets they need:
[`docs/admin.md`](../docs/admin.md).

The read-only-by-default image Storage backfill is documented in [`scripts/README.md`](scripts/README.md).
