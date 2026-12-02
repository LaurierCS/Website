import { csvFile } from '../../../src/lib/csv/csv-formats';
import { TEAM_CSV } from '../../../src/lib/csv/team-csv';
import type { TeamMember } from '../../../src/types/team';
import { cellsOf, lines } from './csv-test-helpers';

const SAM: TeamMember = {
  id: '6f1c2b8e-2d1a-4c5e-9b7f-0a1b2c3d4e5f',
  name: 'Sam Rivera',
  role: 'VP Engineering',
  department: 'Engineering',
  isPublic: false,
  photoPath: null,
  pictureUrl: null,
  githubUrl: 'https://github.com/samrivera',
  linkedinUrl: null,
};

describe('the team as a CSV file', () => {
  it('writes the team with hidden members included and is_public as true or false', () => {
    expect(lines(csvFile(TEAM_CSV, [SAM], '2026-11-22').text)).toEqual([
      'id,name,role,department,is_public,github_url,linkedin_url',
      '6f1c2b8e-2d1a-4c5e-9b7f-0a1b2c3d4e5f,Sam Rivera,VP Engineering,Engineering,false,https://github.com/samrivera,',
    ]);
  });
});

describe('reading a team row back', () => {
  const row = { ...TEAM_CSV.toRow(SAM), id: '' };

  it('gives the fields to save, reading TRUE and FALSE the way Excel writes them', () => {
    expect(TEAM_CSV.fromRow(cellsOf({ ...row, is_public: 'TRUE', role: ' ' }), null)).toEqual({
      ok: true,
      fields: {
        name: 'Sam Rivera',
        role: null,
        department: 'Engineering',
        githubUrl: 'https://github.com/samrivera',
        linkedinUrl: null,
        isPublic: true,
      },
    });
  });

  it('refuses what the team form refuses, listing the departments it accepts', () => {
    const result = TEAM_CSV.fromRow(cellsOf({ ...row, name: '', department: 'Engineers', github_url: 'github.com/sam', is_public: 'yes' }), null);

    expect(result).toEqual({
      ok: false,
      problems: [
        'Give their name.',
        'Use one of the departments: Admin, Finance, Marketing, Outreach, Events, Academics, Engineering.',
        "That isn't a GitHub link. Paste the whole address, like https://github.com/their-name.",
        'Write is_public as true or false.',
      ],
    });
  });
});
