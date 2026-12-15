#!/usr/bin/env node
// Storage image backfill. Defaults to read-only; only --apply replaces objects.
import { createRequire } from 'node:module';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUCKET_LIMITS, skipBeforeConversion, skipsForSavings } from './image-rules.mjs';

const require = createRequire(new URL('../../apps/site/package.json', import.meta.url));
const sharp = require('sharp');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BACKUP = join(ROOT, 'supabase/scripts/.image-backup');
const BUCKETS = BUCKET_LIMITS;
const args = process.argv.slice(2);
const apply = args.includes('--apply');
const dryRun = args.includes('--dry-run') || !apply;
const bucketFlag = args.indexOf('--bucket');
const selected = bucketFlag < 0 ? [...BUCKETS.keys()] : [args[bucketFlag + 1]];
const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (args.includes('--apply') && args.includes('--dry-run')) throw new Error('Choose either --apply or --dry-run.');
if (args.some((arg) => arg.startsWith('--') && !['--apply', '--dry-run', '--bucket'].includes(arg))) {
  throw new Error('Usage: node supabase/scripts/recompress-storage-images.mjs [--dry-run|--apply] [--bucket <name>]');
}
if (!selected.every((name) => BUCKETS.has(name))) throw new Error(`Unknown bucket. Choose: ${[...BUCKETS.keys()].join(', ')}`);
if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.');

const headers = { apikey: key, Authorization: `Bearer ${key}` };
const escaped = (path) => path.split('/').map(encodeURIComponent).join('/');

async function listFolder(bucket, prefix = '') {
  const objects = [];
  for (let offset = 0; ; offset += 1000) {
    const response = await fetch(`${url}/storage/v1/object/list/${bucket}`, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }),
    });
    if (!response.ok) throw new Error(`Listing ${bucket}/${prefix} failed (${response.status}).`);
    const page = await response.json();
    objects.push(...page);
    if (page.length < 1000) break;
  }
  const files = [];
  for (const object of objects) {
    const path = prefix ? `${prefix}/${object.name}` : object.name;
    if (object.id) files.push({ ...object, path });
    else files.push(...await listFolder(bucket, path));
  }
  return files;
}

async function readObject(bucket, path) {
  const response = await fetch(`${url}/storage/v1/object/${bucket}/${escaped(path)}`, { headers });
  if (!response.ok) throw new Error(`Downloading ${bucket}/${path} failed (${response.status}).`);
  return Buffer.from(await response.arrayBuffer());
}

async function saveBackup(bucket, path, original) {
  const target = join(BACKUP, bucket, path);
  try { await access(target); throw new Error(`Backup already exists for ${bucket}/${path}; refusing to replace it.`); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, original, { flag: 'wx' });
  return relative(ROOT, target);
}

async function replaceObject(bucket, path, bytes) {
  const response = await fetch(`${url}/storage/v1/object/${bucket}/${escaped(path)}`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'image/webp', 'Cache-Control': '31536000', 'x-upsert': 'true' },
    body: bytes,
  });
  if (!response.ok) throw new Error(`Replacing ${bucket}/${path} failed (${response.status}).`);
}

let changed = 0;
let skipped = 0;
let beforeTotal = 0;
let afterTotal = 0;
const biggest = [];

for (const bucket of selected) {
  const files = await listFolder(bucket);
  for (const object of files) {
    const path = object.path;
    if (bucket === 'event-media' && path.split('/').includes('docs')) {
      const size = Number(object.metadata?.size ?? 0);
      beforeTotal += size;
      afterTotal += size;
      console.log(`skip ${bucket}/${path}: document folder (${formatBytes(size)})`); skipped++; continue;
    }
    const original = await readObject(bucket, path);
    const size = original.byteLength;
    beforeTotal += size;
    const metadata = await sharp(original, { animated: true }).metadata();
    const sideLimit = BUCKET_LIMITS.get(bucket);
    const dimensions = `${metadata.width ?? '?'}x${metadata.height ?? '?'}`;
    const skipReason = skipBeforeConversion({ bucket, path, size, format: metadata.format, pages: metadata.pages, width: metadata.width, height: metadata.height });
    if (skipReason) {
      console.log(`skip ${bucket}/${path}: ${skipReason} ${size} B ${dimensions} ${metadata.format}`); skipped++; afterTotal += size; continue;
    }
    const converted = await sharp(original, { animated: false }).rotate().resize({ width: sideLimit, height: sideLimit, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    const outMeta = await sharp(converted).metadata();
    const outDimensions = `${outMeta.width ?? '?'}x${outMeta.height ?? '?'}`;
    if (skipsForSavings(size, converted.byteLength)) {
      console.log(`skip ${bucket}/${path}: less than 20% smaller (${size} -> ${converted.byteLength} B)`);
      skipped++; afterTotal += size; continue;
    }
    console.log(`${dryRun ? 'would replace' : 'replace'} ${bucket}/${path}: ${size} B ${dimensions} ${metadata.format} -> ${converted.byteLength} B ${outDimensions} webp (same path serves image/webp)`);
    afterTotal += converted.byteLength;
    biggest.push({ path: `${bucket}/${path}`, before: size, after: converted.byteLength });
    if (apply) {
      const backupPath = await saveBackup(bucket, path, original);
      console.log(`  backup ${backupPath}`);
      await replaceObject(bucket, path, converted);
    }
    changed++;
  }
}

biggest.sort((a, b) => b.before - a.before);
console.log(`\n${dryRun ? 'Dry run' : 'Apply'}: ${changed} ${dryRun ? 'would change' : 'changed'}, ${skipped} skipped.`);
console.log(`Total: ${formatBytes(beforeTotal)} -> ${formatBytes(afterTotal)} (${formatBytes(Math.max(0, beforeTotal - afterTotal))} saved).`);
console.log('Biggest candidates:');
for (const file of biggest.slice(0, 10)) console.log(`  ${file.path}: ${formatBytes(file.before)} -> ${formatBytes(file.after)}`);

function formatBytes(bytes) { return `${(bytes / (1024 * 1024)).toFixed(2)} MB`; }
