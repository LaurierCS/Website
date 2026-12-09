import { getAllByRole, getByRole, getByText, within } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import TeamCredits from '../../src/components/team/TeamCredits.astro';
import { CONCERT } from '../../src/content/concert';
import { CREDITS, TEAM } from '../../src/content/team';
import type { TeamPhoto } from '../../src/lib/photos';
import { crews, type TeamMember } from '../../src/lib/team';

const member = (id: string, name: string, department: string, fields: Partial<TeamMember> = {}): TeamMember => ({
  id,
  name,
  role: 'Director',
  department,
  pictureUrl: null,
  linkedinUrl: null,
  githubUrl: null,
  ...fields,
});

// Ana is in two departments: one person, credited twice.
const CREWS = crews([
  member('ana', 'Ana Park', 'Admin', { role: 'President', linkedinUrl: 'https://www.linkedin.com/in/anapark/' }),
  member('bo', 'Bo Chen', 'Engineering', { role: 'Software Engineer' }),
  member('ana', 'Ana Park', 'Engineering', { role: 'Software Engineer' }),
]);

const STILLS: readonly TeamPhoto[] = [
  { image: 'https://example.supabase.co/storage/v1/object/public/event-photos/team/booth.jpg', alt: 'The team' },
];

/** The section as a visitor's browser gets it. */
async function renderSection(stills: readonly TeamPhoto[] = STILLS, teamCrews = CREWS): Promise<HTMLElement> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(TeamCredits, { props: { copy: TEAM, crews: teamCrews, stills } });
  return new JSDOM(html).window.document.body;
}

describe('TeamCredits', () => {
  it('keeps "The Team" and counts people once even when they are in two departments', async () => {
    const page = await renderSection();
    expect(getByRole(page, 'heading', { level: 2, name: TEAM.title })).toBeDefined();
    expect(getByText(page, TEAM.people(2))).toBeDefined();
    expect(getByText(page, TEAM.departments(2))).toBeDefined();
  });

  it('credits each department under its title on the contact sheet, with everyone in it', async () => {
    const page = await renderSection();
    const titles = getAllByRole(page, 'heading', { level: 3 }).map((heading) => heading.textContent?.trim());
    expect(titles).toEqual([CREDITS.Admin.title, CREDITS.Engineering.title]);
    const engineering = getByRole(page, 'list', { name: `${CREDITS.Engineering.department} team` });
    expect(within(engineering).getAllByRole('listitem')).toHaveLength(2);
  });

  it('cuts the rolling credits into groups of up to three, each with a print each and the only still', async () => {
    const page = await renderSection();
    const lines = [...page.querySelectorAll<HTMLElement>('[data-line]')];
    expect(lines.map((line) => line.dataset.inGroup)).toEqual(['0', '1', '1']);
    const printsOf = (group: number) => page.querySelectorAll(`[data-group="${group}"] [data-person]`).length;
    expect([printsOf(0), printsOf(1)]).toEqual([1, 2]);
    const stillsOf = (group: number) => page.querySelectorAll(`[data-group="${group}"] figure`).length;
    expect([stillsOf(0), stillsOf(1)]).toEqual([1, 1]);
  });

  it('gives each group the next two team photos in turn', async () => {
    const photo = (name: string): TeamPhoto => ({
      image: `https://example.supabase.co/storage/v1/object/public/event-photos/team/${name}.jpg`,
      alt: name,
    });
    const page = await renderSection([photo('booth'), photo('retreat'), photo('hack-night')]);
    const altsOf = (group: number) =>
      [...page.querySelectorAll(`[data-group="${group}"] figure img`)].map((image) => image.getAttribute('alt'));
    expect(altsOf(0)).toEqual(['booth', 'retreat']);
    expect(altsOf(1)).toEqual(['hack-night', 'booth']);
  });

  it('leaves the stills out until a team photo is marked', async () => {
    const page = await renderSection([]);
    expect(page.querySelectorAll('[data-group] figure')).toHaveLength(0);
    expect(page.querySelectorAll('[data-group] [data-person]')).toHaveLength(3);
  });

  it('says that pointing at a name or photo stops the credits too', async () => {
    const page = await renderSection();
    expect(page.textContent).toContain(TEAM.hoverHint);
  });

  it("puts the concert on the presidents' cards, with a way to start it from the keyboard", async () => {
    const page = await renderSection();
    // Admin's credit puts on the concert; the Admin crew is the first group.
    expect(page.querySelector('concert-stage')?.getAttribute('data-groups')).toBe('0');
    // Hidden until the presidents are lit (the script shows it), so it's found by its label rather than by role.
    const start = page.querySelector('button[data-concert-start]');
    expect(start?.getAttribute('aria-label')).toBe(CONCERT.copy.startLabel);
    expect(getByRole(page, 'button', { name: CONCERT.copy.end, hidden: true })).toBeTruthy();
  });

  it('leaves the concert out when no department in the credits puts one on', async () => {
    const page = await renderSection(STILLS, crews([member('bo', 'Bo Chen', 'Engineering')]));
    expect(page.querySelector('concert-stage')).toBeNull();
  });

  it('links to joining the team, right after the counts', async () => {
    const page = await renderSection();
    const join = getByRole(page, 'link', { name: new RegExp(TEAM.join.label) });
    expect(join.getAttribute('href')).toBe(TEAM.join.href);
  });

  it('seats Doug, Coco and Krill on the couch, out of the way of screen readers', async () => {
    const page = await renderSection();
    const couch = page.querySelector<HTMLElement>('couch-crew');
    expect(couch?.getAttribute('aria-hidden')).toBe('true');
    const seated = [...(couch?.querySelectorAll<HTMLElement>('[data-mascot]') ?? [])];
    // Back to front, so Doug on the front cushion is drawn over the others.
    expect(seated.map((mascot) => mascot.dataset.mascot)).toEqual(['krill', 'coco', 'doug']);
    for (const mascot of seated) {
      expect(mascot.querySelector('img[data-body]')?.getAttribute('src')).toContain('couch');
    }
  });

  it('keeps each mascot ready to run off to the concert, hidden until it starts', async () => {
    const page = await renderSection();
    const runners = [...page.querySelectorAll<HTMLElement>('couch-crew [data-runner]')];
    expect(runners.map((runner) => runner.dataset.runner)).toEqual(['krill', 'coco', 'doug']);
    for (const runner of runners) {
      expect(runner.classList.contains('invisible')).toBe(true);
      expect(runner.querySelector('img[data-stride]')?.getAttribute('src')).toContain('run');
    }
  });

  it('sends the mascots over the crowd in their rave outfits', async () => {
    const page = await renderSection();
    const surfers = page.querySelector('[data-crowd]')?.getAttribute('data-surfers')?.split(' ') ?? [];
    expect(surfers).toHaveLength(CONCERT.surfers.length);
    for (const surfer of surfers) expect(surfer).toContain('rave');
  });

  it('links someone only to the profiles they have, in a new tab', async () => {
    const page = await renderSection();
    // On the contact sheet, and her name in the rolling credits.
    const linkedin = getAllByRole(page, 'link', { name: 'Ana Park on LinkedIn' });
    expect(linkedin).toHaveLength(2);
    for (const link of linkedin) {
      expect(link.getAttribute('href')).toBe('https://www.linkedin.com/in/anapark/');
      expect(link.getAttribute('target')).toBe('_blank');
    }
    expect(within(page).queryByRole('link', { name: /GitHub/ })).toBeNull();
    // Bo has no links, so his name is plain text.
    expect(within(page).queryByRole('link', { name: /Bo Chen/ })).toBeNull();
  });

  it("shows someone's initials when there's no photo of them", async () => {
    const page = await renderSection();
    expect(getAllByRole(page, 'list', { name: /team$/ })[0]?.textContent).toContain('AP');
  });
});
