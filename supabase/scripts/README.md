# Storage image backfill

`recompress-storage-images.mjs` reports how existing image objects would change if converted to WebP. It keeps each
object at the same bucket and path, so no database rows need edits. The site and browsers use the object's served
`image/webp` content type; the existing filename extension does not decide the response type.

Run it from the repository root. It uses the `sharp` already installed for `apps/site` and needs `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` in the environment. The script never prints either value.

```sh
node supabase/scripts/recompress-storage-images.mjs --dry-run
node supabase/scripts/recompress-storage-images.mjs --dry-run --bucket event-media
```

Dry run is the default. It reads Storage objects and prints their size, dimensions, format, projected WebP size, and
a summary. It skips animated GIFs, event documents under `event-media/**/docs/`, files under 150 KB already within
their pixel limit, and conversions that are not at least 20% smaller. Posters and event media are capped at 1200px,
team, guest, logo and site media at 800px, and `event-photos` at 1600px.

Only after reviewing a dry run should the project owner run `--apply`. Before each replacement the script saves the
original bytes under `supabase/scripts/.image-backup/<bucket>/<path>` and refuses to replace an object if its backup
cannot be written. The backup folder is ignored by Git. To restore an object, upload its corresponding backup file
to the same bucket and path with upsert enabled, retaining its original content type from Storage metadata. The
backfill is not run by deployment or CI.
