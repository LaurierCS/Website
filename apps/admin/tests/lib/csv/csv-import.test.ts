import { COMPANIES_CSV } from '../../../src/lib/csv/companies-csv';
import { csvFile } from '../../../src/lib/csv/csv-formats';
import { planImport, planImportFile, rowsToSave } from '../../../src/lib/csv/csv-import';
import { TEAM_CSV } from '../../../src/lib/csv/team-csv';
import type { Company } from '../../../src/types/company';
import type { TeamMember } from '../../../src/types/team';

// The planner works the same for every list; companies have the fewest columns, so their files are the shortest.
const GOOGLE: Company = {
  id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  name: 'Google',
  colour: '#4285f4',
  logoPath: 'google.png',
  logoUrl: 'https://lcs.supabase.co/storage/v1/object/public/company-logos/google.png',
  cardLogoPath: null,
  cardLogoUrl: null,
  link: null,
};

const STRIPE: Company = {
  id: '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a',
  name: 'Stripe',
  colour: '#635bff',
  logoPath: null,
  logoUrl: null,
  cardLogoPath: null,
  cardLogoUrl: null,
  link: 'https://stripe.com',
};

const HEADER = 'id,name,colour,link';

/** A file as an exec would save it: a header, then one line per row. */
function file(...lines: string[]): string {
  return [HEADER, ...lines].join('\r\n');
}

describe('planning an import', () => {
  it('treats an exported file read straight back as no changes', () => {
    const exported = csvFile(COMPANIES_CSV, [GOOGLE, STRIPE], '2026-11-22').text;

    expect(planImport(COMPANIES_CSV, exported, [GOOGLE, STRIPE])).toEqual({ status: 'ready', added: [], changed: [], unchanged: 2 });
  });

  it('adds rows with no id, and changes rows with a known id, showing each changed cell', () => {
    const text = file(`${GOOGLE.id},Google,#34a853,`, ',Shopify,#95bf47,https://shopify.com', `${STRIPE.id},Stripe,#635bff,https://stripe.com`);

    expect(planImport(COMPANIES_CSV, text, [GOOGLE, STRIPE])).toEqual({
      status: 'ready',
      added: [{ rowNumber: 3, fields: { name: 'Shopify', colour: '#95bf47', link: 'https://shopify.com' } }],
      changed: [
        {
          rowNumber: 2,
          before: GOOGLE,
          after: { ...GOOGLE, colour: '#34a853' },
          fields: { name: 'Google', colour: '#34a853', link: null },
          cells: [{ column: 'colour', before: '#4285f4', after: '#34a853' }],
        },
      ],
      unchanged: 1,
    });
  });

  it('leaves saved items that are missing from the file alone', () => {
    const plan = planImport(COMPANIES_CSV, file(`${STRIPE.id},Stripe,#635bff,https://stripe.com`), [GOOGLE, STRIPE]);

    expect(plan).toEqual({ status: 'ready', added: [], changed: [], unchanged: 1 });
  });

  it('reads columns in any order', () => {
    const text = ['name,id,colour,link', 'Shopify,,#95bf47,'].join('\r\n');

    expect(planImport(COMPANIES_CSV, text, [])).toMatchObject({ status: 'ready', added: [{ rowNumber: 2, fields: { name: 'Shopify' } }] });
  });

  it('refuses an id nothing saved has, and the same id twice', () => {
    const text = file(
      '00000000-0000-0000-0000-000000000000,Gone,#000000,',
      `${GOOGLE.id},Google,#4285f4,`,
      `${GOOGLE.id},Google again,#4285f4,`,
    );

    expect(planImport(COMPANIES_CSV, text, [GOOGLE])).toEqual({
      status: 'problems',
      problems: [
        { rowNumber: 2, message: 'Nothing saved has this id. Leave the id empty to add it as new.' },
        { rowNumber: 4, message: 'Row 3 has the same id. Each saved item can only be in the file once.' },
      ],
    });
  });

  it("lists every row's problems, and imports nothing while there are any", () => {
    const text = file(',,#95bf47,', ',Shopify,#95bf47,', ',Mozilla,orange,mozilla.org');

    expect(planImport(COMPANIES_CSV, text, [])).toEqual({
      status: 'problems',
      problems: [
        { rowNumber: 2, message: 'Give the company a name.' },
        { rowNumber: 4, message: 'Write colour like #268af9.' },
        { rowNumber: 4, message: "That isn't a whole link. Paste the full address, like https://linktr.ee/their-club." },
      ],
    });
  });

  it('refuses a row with more cells than columns', () => {
    expect(planImport(COMPANIES_CSV, file(',Shopify,#95bf47,,surprise'), [])).toEqual({
      status: 'problems',
      problems: [{ rowNumber: 2, message: 'This row has more cells than the file has columns.' }],
    });
  });

  it("checks the columns before any row, so the wrong list's file says so once", () => {
    const teamFile = csvFile(TEAM_CSV, [], '2026-11-22').text;

    expect(planImport(COMPANIES_CSV, teamFile, [])).toEqual({
      status: 'problems',
      problems: [
        { rowNumber: null, message: 'The file is missing the columns: colour, link. Start from an exported file.' },
        {
          rowNumber: null,
          message: "The file has columns the import doesn't use: role, department, is_public, github_url, linkedin_url. Remove them or start from an exported file.",
        },
      ],
    });
  });

  it('refuses a column that appears twice', () => {
    expect(planImport(COMPANIES_CSV, `${HEADER},name\r\n,Shopify,#95bf47,,Again`, [])).toEqual({
      status: 'problems',
      problems: [{ rowNumber: null, message: 'The column name appears more than once.' }],
    });
  });

  it("says which row has a quote that doesn't close", () => {
    expect(planImport(COMPANIES_CSV, file(',Shopify,#95bf47,', ',"Mozilla,#ff7139,'), [])).toEqual({
      status: 'problems',
      problems: [{ rowNumber: 3, message: 'A quote (") in this row is never closed, so the file can\'t be read.' }],
    });
  });

  it('plans a team import with the same rules as the team form', () => {
    const sam: TeamMember = {
      id: '6f1c2b8e-2d1a-4c5e-9b7f-0a1b2c3d4e5f',
      name: 'Sam Rivera',
      role: 'VP Engineering',
      department: 'Engineering',
      isPublic: false,
      photoPath: 'sam.jpg',
      pictureUrl: 'https://lcs.supabase.co/storage/v1/object/public/team-images/sam.jpg',
      githubUrl: null,
      linkedinUrl: null,
    };
    const text = [
      'id,name,role,department,is_public,github_url,linkedin_url',
      `${sam.id},Sam Rivera,VP Engineering,Engineering,TRUE,,`,
      ',Alex Chen,,Academics,FALSE,,',
    ].join('\r\n');

    expect(planImport(TEAM_CSV, text, [sam])).toMatchObject({
      status: 'ready',
      added: [{ rowNumber: 3, fields: { name: 'Alex Chen', department: 'Academics', isPublic: false } }],
      changed: [{ rowNumber: 2, after: { ...sam, isPublic: true }, cells: [{ column: 'is_public', before: 'false', after: 'true' }] }],
      unchanged: 0,
    });
  });
});

describe('planning an import from a chosen file', () => {
  it('reads the file and plans it', async () => {
    const chosen = new File([file(',Shopify,#95bf47,')], 'companies.csv', { type: 'text/csv' });

    expect(await planImportFile(COMPANIES_CSV, chosen, [])).toMatchObject({ status: 'ready', added: [{ rowNumber: 2 }] });
  });

  it('refuses a file far too big to be a club list, without reading it', async () => {
    const huge = new File(['x'.repeat(1_000_001)], 'huge.csv', { type: 'text/csv' });

    expect(await planImportFile(COMPANIES_CSV, huge, [])).toEqual({
      status: 'problems',
      problems: [{ rowNumber: null, message: 'This file is over 1 MB, which is far bigger than a club list. Check it is the right file.' }],
    });
  });
});

describe('the rows an import saves', () => {
  it('sends new rows as they are and changed rows with their id', () => {
    const plan = planImport(COMPANIES_CSV, file(`${GOOGLE.id},Google,#34a853,`, ',Shopify,#95bf47,'), [GOOGLE]);
    if (plan.status !== 'ready') throw new Error('The file should have no problems.');

    expect(rowsToSave(plan)).toEqual({
      added: [{ name: 'Shopify', colour: '#95bf47', link: null }],
      changed: [{ id: GOOGLE.id, fields: { name: 'Google', colour: '#34a853', link: null } }],
    });
  });
});
