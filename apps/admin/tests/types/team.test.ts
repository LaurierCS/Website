import { DEPARTMENTS, groupByDepartment, seniority, type Department, type TeamMember } from '../../src/types/team';

function member(name: string, department: Department): TeamMember {
  return {
    id: crypto.randomUUID(),
    name,
    role: null,
    department,
    isPublic: true,
    photoPath: null,
    pictureUrl: null,
    githubUrl: null,
    linkedinUrl: null,
  };
}

describe('groupByDepartment', () => {
  it('lists the known departments in their usual order, keeping each group in the order given', () => {
    const groups = groupByDepartment([
      member('Ana', 'Marketing'),
      member('Ben', 'Academics'),
      member('Cy', 'Marketing'),
      member('Di', 'Engineering'),
    ]);

    expect(groups.map((group) => [group.department, group.members.map((m) => m.name)])).toEqual([
      ['Marketing', ['Ana', 'Cy']],
      ['Academics', ['Ben']],
      ['Engineering', ['Di']],
    ]);
  });

  it('puts the most senior first in each department, keeping name order among equals', () => {
    const withRole = (name: string, role: string | null): TeamMember => ({ ...member(name, 'Admin'), role });
    const groups = groupByDepartment([
      withRole('Aryan', 'Executive Vice President'),
      withRole('Bo', null),
      withRole('Cy', 'Director'),
      withRole('Michelle', 'President'),
      withRole('Naomi', 'President'),
      withRole('Vi', 'VP'),
    ]);
    expect(groups[0]?.members.map((m) => m.name)).toEqual(['Michelle', 'Naomi', 'Aryan', 'Vi', 'Cy', 'Bo']);
  });

  it('skips empty departments', () => {
    expect(groupByDepartment([member('Cy', 'Events')])).toEqual([{ department: 'Events', members: [expect.objectContaining({ name: 'Cy' })] }]);
    expect(groupByDepartment([])).toEqual([]);
    expect(DEPARTMENTS.length).toBeGreaterThan(0);
  });
});

describe('seniority', () => {
  it.each([
    ['President', 0],
    ['Co-President', 0],
    ['Executive Vice President', 1],
    ['Executive VP', 1],
    ['EVP', 1],
    ['Vice President', 2],
    ['VP', 2],
    ['Director', 3],
    ['Software Engineer', 4],
    [null, 4],
  ])('ranks %s as %i', (role, rank) => {
    expect(seniority(role)).toBe(rank);
  });
});
