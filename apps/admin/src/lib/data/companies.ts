/**
 * Reading, adding, changing, importing and deleting the companies guests work at, in Supabase v2, with their two
 * logos (framed for a speaker's face and for the back of their card) and their link. Rows are checked and turned
 * into `Company`s here, once.
 */
import { z } from 'zod';
import {
  type Company,
  type CompanyFields,
  CompanySchema,
  LOGO_PLACES,
  type LogoChanges,
  type LogoPlace,
} from '../../types/company';
import { IMPORT_FAILED, type ImportRows } from '../csv/csv-import';
import { UnavailableError } from '../server/errors';
import { BUCKETS, publicUrl, removeImage, uploadImage } from '../server/storage';
import { getSupabase } from '../server/supabase';
import type { CheckedImage, PictureChange } from '../ui/images';

const COLUMNS = 'id, name, colour, logo_path, card_logo_path, link';
// Postgres's code for a unique rule broken, here a company name that's already taken.
const NAME_TAKEN = '23505';

const v2 = () => getSupabase().schema('v2');

const CompanyRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  colour: z.string(),
  logo_path: z.string().nullable(),
  card_logo_path: z.string().nullable(),
  link: z.string().nullable(),
});

/** Where each logo's file is now, on a saved company. */
const SAVED_PATH: Readonly<Record<LogoPlace, (company: Company) => string | null>> = {
  face: (company) => company.logoPath,
  card: (company) => company.cardLogoPath,
};

/**
 * Every company, sorted by name. Empty when there are none. A row that doesn't fit `Company` is left out and
 * logged.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listCompanies(): Promise<readonly Company[]> {
  const { data, error } = await v2().from('companies').select(COLUMNS).order('name');
  if (error) throw new UnavailableError('Companies could not be loaded.', { cause: error });
  return data.flatMap((row) => toCompany(row) ?? []);
}

/**
 * Adds a company, uploading its logos first when they were given, and returns it. If the company can't be saved,
 * the uploaded logos are deleted again.
 * @throws UnavailableError when it could not be saved, including when a company with that name already exists.
 */
export async function createCompany(
  fields: CompanyFields,
  logos: LogoChanges<CheckedImage | null>,
): Promise<Company> {
  const face = logos.face ? await uploadImage(BUCKETS.logos, logos.face) : null;
  const card = logos.card ? await uploadImage(BUCKETS.logos, logos.card) : null;
  const { data, error } = await v2()
    .from('companies')
    .insert({ ...toRow(fields), logo_path: face, card_logo_path: card })
    .select(COLUMNS)
    .maybeSingle();
  const company = error ? null : toCompany(data);
  if (!company) {
    await removeAll([face, card]);
    throw new UnavailableError(failureFor(fields, error), { cause: error });
  }
  return company;
}

/**
 * Saves a company's name, colour and link, and the change to each logo: a new one, none, or the one it has. A
 * replaced or removed logo's file is deleted once the company stops using it; if saving fails, the new uploads are
 * deleted instead.
 * @throws UnavailableError when it could not be saved (Supabase down, the name taken, or the update refused).
 */
export async function updateCompany(
  company: Company,
  fields: CompanyFields,
  logos: LogoChanges<PictureChange>,
): Promise<void> {
  const face = await newPathFor(logos.face);
  const card = await newPathFor(logos.card);
  const row = {
    ...toRow(fields),
    ...(logos.face.kind === 'keep' ? {} : { logo_path: face }),
    ...(logos.card.kind === 'keep' ? {} : { card_logo_path: card }),
  };
  const { data, error } = await v2().from('companies').update(row).eq('id', company.id).select('id');
  if (error || data.length === 0) {
    await removeAll([face, card]);
    throw new UnavailableError(failureFor(fields, error), { cause: error });
  }
  const replaced = LOGO_PLACES.filter((place) => logos[place].kind !== 'keep');
  await removeAll(replaced.map((place) => SAVED_PATH[place](company)));
}

/**
 * Deletes a company and then its logo files. Its guests stay, with no company, and it comes off every event it
 * was a partner on.
 * @throws UnavailableError when it could not be deleted (Supabase down, or the delete refused).
 */
export async function deleteCompany(company: Company): Promise<void> {
  const { data, error } = await v2().from('companies').delete().eq('id', company.id).select('id');
  if (error || data.length === 0) {
    throw new UnavailableError(`${company.name} couldn't be deleted.`, { cause: error });
  }
  await removeAll([company.logoPath, company.cardLogoPath]);
}

/**
 * Saves a checked CSV import in one go, all or nothing: the new companies, then the name, colour and link of the
 * changed ones (by `id`). Logos are never touched.
 * @throws UnavailableError when nothing could be saved (Supabase down, the import refused, a changed company gone,
 * or a name another company already has).
 */
export async function importCompanies({ added, changed }: ImportRows<CompanyFields>): Promise<void> {
  const { error } = await v2().rpc('import_companies', {
    new_rows: added.map(toRow),
    changed_rows: changed.map(({ id, fields }) => ({ id, ...toRow(fields) })),
  });
  if (error?.code === NAME_TAKEN) {
    throw new UnavailableError('Two companies would have the same name, so nothing was changed. Give each its own.', { cause: error });
  }
  if (error) throw new UnavailableError(IMPORT_FAILED, { cause: error });
}

/** The columns for a company's own fields. */
function toRow(fields: CompanyFields) {
  return { name: fields.name, colour: fields.colour.toLowerCase(), link: fields.link };
}

/** Uploads a new logo and returns where it is; null when the logo is kept or taken off. */
async function newPathFor(change: PictureChange): Promise<string | null> {
  return change.kind === 'replace' ? uploadImage(BUCKETS.logos, change.image) : null;
}

/** Deletes the logo files at these paths, skipping the ones that aren't there. */
async function removeAll(paths: readonly (string | null)[]): Promise<void> {
  for (const path of paths) if (path) await removeImage(BUCKETS.logos, path);
}

/** Why a company couldn't be saved, in words for the exec. */
function failureFor(fields: CompanyFields, error: { code?: string } | null): string {
  return error?.code === NAME_TAKEN
    ? `There's already a company called ${fields.name}.`
    : `${fields.name} couldn't be saved.`;
}

function toCompany(row: unknown): Company | null {
  const columns = CompanyRowSchema.safeParse(row);
  if (!columns.success) return skipped(row, columns.error);
  const { id, name, colour, logo_path, card_logo_path, link } = columns.data;
  const parsed = CompanySchema.safeParse({
    id,
    name,
    colour,
    logoPath: logo_path,
    logoUrl: logo_path ? publicUrl(BUCKETS.logos, logo_path) : null,
    cardLogoPath: card_logo_path,
    cardLogoUrl: card_logo_path ? publicUrl(BUCKETS.logos, card_logo_path) : null,
    link,
  });
  return parsed.success ? parsed.data : skipped(row, parsed.error);
}

/** Logs a row that doesn't fit, so one bad row can't hide every other company. */
function skipped(row: unknown, error: z.ZodError): null {
  const id = typeof row === 'object' && row !== null && 'id' in row ? row.id : undefined;
  console.warn('companies.row_skipped', { id, problems: error.issues.map((issue) => issue.path.join('.')) });
  return null;
}
