import { createCompany, deleteCompany, importCompanies, listCompanies, updateCompany } from '../../../src/lib/data/companies';
import { UnavailableError } from '../../../src/lib/server/errors';
import { BUCKETS, removeImage, uploadImage } from '../../../src/lib/server/storage';
import type { CheckedImage } from '../../../src/lib/ui/images';
import type { Company } from '../../../src/types/company';
import { installV2Rpc, installV2Supabase, STORAGE_BASE } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');
vi.mock('../../../src/lib/server/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/lib/server/storage')>()),
  uploadImage: vi.fn(),
  removeImage: vi.fn(),
}));

const ROW = {
  id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  name: 'Shopify',
  colour: '#95bf47',
  logo_path: 'shopify.png',
  card_logo_path: null,
  link: null,
};
const SHOPIFY: Company = {
  id: ROW.id,
  name: 'Shopify',
  colour: '#95bf47',
  logoPath: 'shopify.png',
  logoUrl: `${STORAGE_BASE}/${BUCKETS.logos}/shopify.png`,
  cardLogoPath: null,
  cardLogoUrl: null,
  link: null,
};
const NO_LOGOS = { face: null, card: null };
const KEEP_BOTH = { face: { kind: 'keep' }, card: { kind: 'keep' } } as const;
const FIELDS = { name: 'Shopify', colour: '#95BF47', link: null };
const LOGO: CheckedImage = { file: new File(['x'], 'shopify.png', { type: 'image/png' }), extension: 'png' };
const NEW_PATH = 'new-logo.png';

beforeEach(() => {
  vi.mocked(uploadImage).mockResolvedValue(NEW_PATH);
});

describe('listCompanies', () => {
  it('turns rows into companies with their logo, sorted by name', async () => {
    const order = vi.fn().mockResolvedValue({ data: [ROW], error: null });
    installV2Supabase({ companies: { select: vi.fn(() => ({ order })) } });

    expect(await listCompanies()).toEqual([SHOPIFY]);
    expect(order).toHaveBeenCalledWith('name');
  });

  it('reads the logo framed for the back of the card', async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ ...ROW, card_logo_path: 'shopify-wide.png' }], error: null });
    installV2Supabase({ companies: { select: vi.fn(() => ({ order })) } });

    expect(await listCompanies()).toEqual([
      { ...SHOPIFY, cardLogoPath: 'shopify-wide.png', cardLogoUrl: `${STORAGE_BASE}/${BUCKETS.logos}/shopify-wide.png` },
    ]);
  });

  it('reads the link to their own page', async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ ...ROW, link: 'https://linktr.ee/shopify' }], error: null });
    installV2Supabase({ companies: { select: vi.fn(() => ({ order })) } });

    expect(await listCompanies()).toEqual([{ ...SHOPIFY, link: 'https://linktr.ee/shopify' }]);
  });

  it('gives a company with no logo no logo address', async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ ...ROW, logo_path: null }], error: null });
    installV2Supabase({ companies: { select: vi.fn(() => ({ order })) } });

    expect(await listCompanies()).toEqual([{ ...SHOPIFY, logoPath: null, logoUrl: null }]);
  });

  it('leaves out a row with a colour the admin can not show', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const order = vi.fn().mockResolvedValue({ data: [ROW, { ...ROW, colour: 'green' }], error: null });
    installV2Supabase({ companies: { select: vi.fn(() => ({ order })) } });

    expect(await listCompanies()).toEqual([SHOPIFY]);
    expect(warn).toHaveBeenCalledWith('companies.row_skipped', expect.any(Object));
  });

  it('reports a failed read as unavailable', async () => {
    const order = vi.fn().mockResolvedValue({ data: null, error: { message: 'down' } });
    installV2Supabase({ companies: { select: vi.fn(() => ({ order })) } });

    await expect(listCompanies()).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('createCompany', () => {
  const inserting = (result: unknown) => {
    const insert = vi.fn(() => ({ select: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue(result) })) }));
    installV2Supabase({ companies: { insert } });
    return insert;
  };

  it('saves the name and a lower-case colour with no logo, and returns the company', async () => {
    const insert = inserting({ data: { ...ROW, logo_path: null }, error: null });

    expect(await createCompany(FIELDS, NO_LOGOS)).toEqual({ ...SHOPIFY, logoPath: null, logoUrl: null });
    expect(insert).toHaveBeenCalledWith({ name: 'Shopify', colour: '#95bf47', link: null, logo_path: null, card_logo_path: null });
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('uploads each logo first and saves where they are', async () => {
    vi.mocked(uploadImage).mockResolvedValueOnce('face.png').mockResolvedValueOnce('card.png');
    const insert = inserting({ data: { ...ROW, logo_path: 'face.png', card_logo_path: 'card.png' }, error: null });

    await createCompany(FIELDS, { face: LOGO, card: LOGO });

    expect(uploadImage).toHaveBeenCalledWith(BUCKETS.logos, LOGO);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ logo_path: 'face.png', card_logo_path: 'card.png' }));
  });

  it('says so when the name is already taken, and deletes the uploaded logo', async () => {
    inserting({ data: null, error: { code: '23505', message: 'duplicate key' } });

    await expect(createCompany(FIELDS, { face: LOGO, card: null })).rejects.toThrow(
      "There's already a company called Shopify.",
    );
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.logos, NEW_PATH);
  });

  it('reports any other failure as unavailable', async () => {
    inserting({ data: null, error: { code: '08006', message: 'down' } });

    await expect(createCompany(FIELDS, NO_LOGOS)).rejects.toThrow("Shopify couldn't be saved.");
  });
});

describe('updateCompany', () => {
  const updating = (result: unknown) => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(result) })) }));
    installV2Supabase({ companies: { update } });
    return update;
  };
  const SAVED = { data: [{ id: ROW.id }], error: null };

  it('saves the name, colour and link and leaves the logo alone', async () => {
    const update = updating(SAVED);

    await updateCompany(SHOPIFY, { name: 'Shopify Inc', colour: '#95bf47', link: 'https://shopify.com' }, KEEP_BOTH);

    expect(update).toHaveBeenCalledWith({ name: 'Shopify Inc', colour: '#95bf47', link: 'https://shopify.com' });
    expect(uploadImage).not.toHaveBeenCalled();
    expect(removeImage).not.toHaveBeenCalled();
  });

  it('puts a new logo in place and deletes the old file', async () => {
    const update = updating(SAVED);

    await updateCompany(SHOPIFY, FIELDS, { ...KEEP_BOTH, face: { kind: 'replace', image: LOGO } });

    expect(update).toHaveBeenCalledWith(expect.objectContaining({ logo_path: NEW_PATH }));
    expect(update).toHaveBeenCalledWith(expect.not.objectContaining({ card_logo_path: expect.anything() }));
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.logos, 'shopify.png');
  });

  it('saves a card logo without touching the face logo', async () => {
    const update = updating(SAVED);

    await updateCompany(SHOPIFY, FIELDS, { ...KEEP_BOTH, card: { kind: 'replace', image: LOGO } });

    expect(update).toHaveBeenCalledWith({ name: 'Shopify', colour: '#95bf47', link: null, card_logo_path: NEW_PATH });
    expect(removeImage).not.toHaveBeenCalled();
  });

  it('takes the logo off and deletes its file', async () => {
    const update = updating(SAVED);

    await updateCompany(SHOPIFY, FIELDS, { ...KEEP_BOTH, face: { kind: 'remove' } });

    expect(update).toHaveBeenCalledWith(expect.objectContaining({ logo_path: null }));
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.logos, 'shopify.png');
  });

  it('keeps the old logo and deletes the new upload when saving fails', async () => {
    updating({ data: [], error: null });

    await expect(updateCompany(SHOPIFY, FIELDS, { ...KEEP_BOTH, face: { kind: 'replace', image: LOGO } })).rejects.toThrow(
      "Shopify couldn't be saved.",
    );
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.logos, NEW_PATH);
    expect(removeImage).not.toHaveBeenCalledWith(BUCKETS.logos, 'shopify.png');
  });
});

describe('deleteCompany', () => {
  const deleting = (result: unknown) => {
    const remove = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(result) })) }));
    installV2Supabase({ companies: { delete: remove } });
    return remove;
  };

  it('deletes the company, then its logo files', async () => {
    const remove = deleting({ data: [{ id: ROW.id }], error: null });

    await deleteCompany({ ...SHOPIFY, cardLogoPath: 'shopify-wide.png' });

    expect(remove).toHaveBeenCalled();
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.logos, 'shopify.png');
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.logos, 'shopify-wide.png');
  });

  it('keeps the logos and says so when the delete is refused', async () => {
    deleting({ data: [], error: null });

    await expect(deleteCompany(SHOPIFY)).rejects.toThrow("Shopify couldn't be deleted.");
    expect(removeImage).not.toHaveBeenCalled();
  });
});

describe('importCompanies', () => {
  it('saves the new and changed companies in one call, all or nothing, and never their logos', async () => {
    const rpc = installV2Rpc({ error: null });

    await importCompanies({ added: [FIELDS], changed: [{ id: SHOPIFY.id, fields: { ...FIELDS, link: 'https://shopify.com' } }] });

    expect(rpc).toHaveBeenCalledWith('import_companies', {
      new_rows: [{ name: 'Shopify', colour: '#95bf47', link: null }],
      changed_rows: [{ id: SHOPIFY.id, name: 'Shopify', colour: '#95bf47', link: 'https://shopify.com' }],
    });
  });

  it('says two companies would share a name when the database refuses one', async () => {
    installV2Rpc({ error: { code: '23505', message: 'duplicate key value violates unique constraint "companies_name_key"' } });

    await expect(importCompanies({ added: [FIELDS], changed: [] })).rejects.toThrow(
      new UnavailableError('Two companies would have the same name, so nothing was changed. Give each its own.'),
    );
  });

  it('says nothing was changed when the database refuses the import', async () => {
    installV2Rpc({ error: { message: 'Only 0 of 1 changed companies could be saved.' } });

    await expect(importCompanies({ added: [], changed: [{ id: SHOPIFY.id, fields: FIELDS }] })).rejects.toThrow(
      new UnavailableError("The import couldn't be saved, so nothing was changed."),
    );
  });
});
