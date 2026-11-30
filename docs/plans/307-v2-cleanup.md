# Plan: v2 event photo and location cleanup

## Changes

- Remove the unused `v2.event_photos` table and its admin data layer. Event posters stay in
  `v2.events.poster_path`; gallery photos stay in `v2.photos`.
- Drop `v2.events.location` only after the live data check confirms no in-person event would lose its place.
- Update v2 populate/verification scripts, the admin event and CSV flows, documentation, generated types,
  and the README diagram to reflect the resulting schema.
- Leave all storage buckets and files, and the public v1 schema, untouched.

## Checks

1. Read issue #307, this folder's README and every numbered v2 SQL step.
2. Read-only live checks: compare cover rows with `poster_path`; list non-cover rows; inspect dependencies on
   `event_photos`; identify events whose location is not represented by building/format; inspect dependencies
   on `events.location` and confirm the CSV RPCs do not target v2.
3. Update code and SQL; recheck references and generate the diagram from live v2 metadata after the approved
   database change.
4. Run the requested lint, tests and builds in `apps/admin` and `apps/site`; exercise the admin poster and CSV
   flows where the local environment permits.

## Order

1. Commit this plan before implementation.
2. Complete live read-only checks and report results. If location rows remain unmapped, retain the column and
   mention the follow-up in the PR and issue.
3. Make and verify the focused code and documentation changes; add a transactional SQL step with a 5-second
   lock timeout and guard checks.
4. Show the exact SQL and check results and wait for explicit approval before any live database write.
5. After an approved database change, regenerate types and refresh the diagram from live schema metadata.
6. Commit, push, and open the PR with checks, SQL outcome, exclusions, and a rendered diagram screenshot.

## Rollback

- Before the SQL step is applied, revert its code commit to restore the removed APIs and schema documentation.
- The SQL step runs inside a transaction; replacing its final `commit` with `rollback` is a dry run.
- After commit, restore the old column/table from a database backup or an explicit reverse migration. The
  removed location values and cover rows cannot be reconstructed from the dropped schema alone, so retain a
  database backup before applying the destructive step. Storage objects are outside this change and remain
  untouched.
