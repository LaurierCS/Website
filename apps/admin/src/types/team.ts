/**
 * An LCS team member as the admin works with them, matching the v2 `team` table.
 */
import { z } from 'zod';

/** The club's departments, in the order the site lists them. The team form offers exactly these. */
export const DEPARTMENTS = ['Admin', 'Finance', 'Marketing', 'Outreach', 'Events', 'Academics', 'Engineering'] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const TeamMemberSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1, 'Give their name.'),
  role: z.string().nullable(),
  department: z.enum(DEPARTMENTS),
  /** Shown on the public site. */
  isPublic: z.boolean(),
  /** Path in the `team-images` bucket, when there is a photo. */
  photoPath: z.string().nullable(),
  pictureUrl: z.url().nullable(),
  githubUrl: z.url().nullable(),
  linkedinUrl: z.url().nullable(),
});
export type TeamMember = Readonly<z.infer<typeof TeamMemberSchema>>;

/** What an exec fills in for a member. The database only accepts the seven departments, so it is one of them. */
export type MemberFields = Readonly<
  Pick<TeamMember, 'name' | 'role' | 'githubUrl' | 'linkedinUrl' | 'isPublic'> & { department: Department }
>;

/** What a crew badge shows: a saved member on the Team board, or the team form as it is filled in. */
export type BadgeFace = Readonly<Pick<TeamMember, 'name' | 'role' | 'pictureUrl' | 'githubUrl' | 'linkedinUrl' | 'isPublic'>>;

/** One department's heading and its members. */
export type DepartmentGroup = Readonly<{ department: string; members: readonly TeamMember[] }>;

/**
 * The words in a role that put someone ahead in their department, most senior first: presidents (and
 * co-presidents), then EVPs, then VPs, then directors. Anyone else comes after, and so does a missing role. The
 * site's team credits rank roles the same way, so the crew board and the site list people in the same order.
 */
const SENIORITY = ['president', 'evp', 'vp', 'director'] as const;

/** Titles spelled out in full, read as their short form so a vice president isn't taken for a president. */
const SPELLED_OUT = [
  [/executive\s+(vice[\s-]+president|vp)/g, 'evp'],
  [/vice[\s-]+president/g, 'vp'],
] as const;

/** How senior a role is: its place in `SENIORITY`, or after all of them. "VP" and "Vice President" are 2. */
export function seniority(role: string | null): number {
  const lower = (role ?? '').toLowerCase();
  const title = SPELLED_OUT.reduce((text, [full, short]) => text.replace(full, short), lower);
  const words = new Set(title.split(/[^a-z]+/));
  const rank = SENIORITY.findIndex((word) => words.has(word));
  return rank === -1 ? SENIORITY.length : rank;
}

/**
 * Members grouped by department: the known departments first in their usual order, then any other spelling
 * found in the table. Empty departments are left out. In each, the most senior come first (`seniority`), keeping
 * the order they came in (by name) among equals.
 */
export function groupByDepartment(members: readonly TeamMember[]): readonly DepartmentGroup[] {
  const byDepartment = new Map<string, TeamMember[]>();
  for (const member of members) {
    byDepartment.set(member.department, [...(byDepartment.get(member.department) ?? []), member]);
  }
  return DEPARTMENTS.flatMap((department) => {
    const group = byDepartment.get(department);
    if (!group) return [];
    return [{ department, members: group.toSorted((a, b) => seniority(a.role) - seniority(b.role)) }];
  });
}