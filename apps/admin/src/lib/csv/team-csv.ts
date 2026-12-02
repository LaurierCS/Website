/**
 * The team as a CSV file: every field of the team form except the photo, which is a file. A row is checked by the
 * team form's own rules.
 */
import { DEPARTMENTS, type MemberFields, type TeamMember } from '../../types/team';
import { MemberFormSchema, toMemberFields } from '../form/member-form';
import { csvFormat, problemsIn, type RowResult } from './csv-formats';

export const TEAM_CSV = csvFormat({
  fileName: 'lcs-team',
  columns: ['id', 'name', 'role', 'department', 'is_public', 'github_url', 'linkedin_url'],
  toRow: (member: TeamMember) => ({
    id: member.id,
    name: member.name,
    role: member.role ?? '',
    department: member.department,
    is_public: member.isPublic ? 'true' : 'false',
    github_url: member.githubUrl ?? '',
    linkedin_url: member.linkedinUrl ?? '',
  }),
  fromRow: (cell): RowResult<MemberFields> => {
    // Excel turns true and false into TRUE and FALSE when it saves, so any case is read.
    const shown = cell('is_public').trim().toLowerCase();
    const isPublic = shown === 'true' ? true : shown === 'false' ? false : null;
    const parsed = MemberFormSchema.safeParse({
      name: cell('name'),
      role: cell('role'),
      department: cell('department').trim(),
      githubUrl: cell('github_url'),
      linkedinUrl: cell('linkedin_url'),
      isPublic: isPublic ?? false,
    });
    const problems = [
      ...(parsed.success ? [] : problemsIn(parsed.error, { department: `Use one of the departments: ${DEPARTMENTS.join(', ')}.` })),
      ...(isPublic === null ? ['Write is_public as true or false.'] : []),
    ];
    if (!parsed.success || problems.length > 0) return { ok: false, problems };
    return { ok: true, fields: toMemberFields(parsed.data) };
  },
});
