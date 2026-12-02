import { COMPANIES_CSV } from '../../../src/lib/csv/companies-csv';
import { csvFile } from '../../../src/lib/csv/csv-formats';
import type { Company } from '../../../src/types/company';
import { cellsOf, lines } from './csv-test-helpers';

const STRIPE: Company = {
  id: '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a',
  name: 'Stripe',
  colour: '#635bff',
  logoPath: 'stripe.png',
  logoUrl: 'https://lcs.supabase.co/storage/v1/object/public/company-logos/stripe.png',
  cardLogoPath: null,
  cardLogoUrl: null,
  link: 'https://stripe.com',
};

describe('companies as a CSV file', () => {
  it('writes each company with its colour and link, and no logos', () => {
    expect(lines(csvFile(COMPANIES_CSV, [STRIPE], '2026-11-22').text)).toEqual([
      'id,name,colour,link',
      '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a,Stripe,#635bff,https://stripe.com',
    ]);
  });
});

describe('reading a company row back', () => {
  const row = { ...COMPANIES_CSV.toRow(STRIPE), id: '' };

  it('gives the fields to save, with the colour in lower case and an empty link as none', () => {
    expect(COMPANIES_CSV.fromRow(cellsOf({ ...row, name: ' Stripe ', colour: '#635BFF', link: '' }), null)).toEqual({
      ok: true,
      fields: { name: 'Stripe', colour: '#635bff', link: null },
    });
  });

  it('refuses what the company sheet refuses, in words for a spreadsheet', () => {
    expect(COMPANIES_CSV.fromRow(cellsOf({ ...row, name: '', colour: 'purple', link: 'http://stripe.com' }), null)).toEqual({
      ok: false,
      problems: [
        'Give the company a name.',
        'Write colour like #268af9.',
        "That isn't a whole link. Paste the full address, like https://linktr.ee/their-club.",
      ],
    });
  });
});
