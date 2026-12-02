import { csvFile } from '../../../src/lib/csv/csv-formats';
import { guestsCsv } from '../../../src/lib/csv/guests-csv';
import type { Company } from '../../../src/types/company';
import type { Guest } from '../../../src/types/guest';
import { cellsOf, lines } from './csv-test-helpers';

const GOOGLE: Company = {
  id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  name: 'Google',
  colour: '#4285f4',
  logoPath: null,
  logoUrl: null,
  cardLogoPath: null,
  cardLogoUrl: null,
  link: null,
};

const ALEX: Guest = {
  id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  name: 'Alex Astrum',
  title: 'Developer Relations Engineer',
  companyId: GOOGLE.id,
  picturePath: 'alex.jpg',
  pictureUrl: 'https://lcs.supabase.co/storage/v1/object/public/guest-photos/alex.jpg',
  linkUrl: 'https://www.linkedin.com/in/alex-astrum',
};

const GUESTS_CSV = guestsCsv([GOOGLE]);

describe('guests as a CSV file', () => {
  it('writes each guest with their company by name, and no headshot', () => {
    expect(lines(csvFile(GUESTS_CSV, [ALEX, { ...ALEX, id: '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b', name: 'Mubin', companyId: null }], '2026-11-22').text)).toEqual([
      'id,name,title,company,link_url',
      '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f,Alex Astrum,Developer Relations Engineer,Google,https://www.linkedin.com/in/alex-astrum',
      '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b,Mubin,Developer Relations Engineer,,https://www.linkedin.com/in/alex-astrum',
    ]);
  });
});

describe('reading a guest row back', () => {
  const row = { ...GUESTS_CSV.toRow(ALEX), id: '' };

  it('finds the company by its name, in any case', () => {
    expect(GUESTS_CSV.fromRow(cellsOf({ ...row, company: ' google ', title: ' ' }), null)).toEqual({
      ok: true,
      fields: { name: 'Alex Astrum', title: null, companyId: GOOGLE.id, linkUrl: 'https://www.linkedin.com/in/alex-astrum' },
    });
  });

  it('reads an empty company as none', () => {
    expect(GUESTS_CSV.fromRow(cellsOf({ ...row, company: '' }), null)).toMatchObject({ ok: true, fields: { companyId: null } });
  });

  it("says to add a company first when the name isn't one, and refuses what the guest form refuses", () => {
    expect(GUESTS_CSV.fromRow(cellsOf({ ...row, name: '', company: 'Stripe', link_url: 'linkedin.com/in/alex' }), null)).toEqual({
      ok: false,
      problems: [
        "There's no company called Stripe. Add it on Companies first, or leave company empty.",
        'Give the guest a name.',
        "That isn't a whole link. Paste the full address, like https://www.linkedin.com/in/their-name.",
      ],
    });
  });
});
