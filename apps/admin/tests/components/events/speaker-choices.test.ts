import { guestChoices, teamChoices } from '../../../src/components/events/speaker-choices';
import type { Company } from '../../../src/types/company';
import type { EventHost } from '../../../src/types/event-host';
import type { Guest } from '../../../src/types/guest';
import type { TeamMember } from '../../../src/types/team';

const GOOGLE: Company = { id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', name: 'Google', colour: '#4285f4', logoPath: null, logoUrl: null, cardLogoPath: null, cardLogoUrl: null, link: null };

const guest = (id: string, name: string, overrides: Partial<Guest> = {}): Guest => ({
  id,
  name,
  title: null,
  companyId: null,
  picturePath: null,
  pictureUrl: null,
  linkUrl: null,
  ...overrides,
});

const member = (id: string, name: string, overrides: Partial<TeamMember> = {}): TeamMember => ({
  id,
  name,
  role: null,
  department: 'Admin',
  isPublic: true,
  photoPath: null,
  pictureUrl: null,
  githubUrl: null,
  linkedinUrl: null,
  ...overrides,
});

const ALEX = guest('1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f', 'Alex Astrum', { title: 'Sr. Developer Relations Engineer', companyId: GOOGLE.id });
const MUBIN = guest('2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b', 'Mubin Qureshi', { title: 'Software Engineer' });
const MICHELLE = member('3e9c2f5a-0d7b-4a8e-9f6c-1d2e3f4a5b6c', 'Michelle Chala', { role: 'President' });
const DAVID = member('4f0d3a6b-1e8c-4b9f-8a7d-2e3f4a5b6c7d', 'David Zhao', { role: 'Software Engineer' });

describe('guestChoices', () => {
  it('offers every guest alphabetically, with their title and company', () => {
    const choices = guestChoices([MUBIN, ALEX], [GOOGLE], [], '');

    expect(choices.map((host) => host.name)).toEqual(['Alex Astrum', 'Mubin Qureshi']);
    expect(choices[0]).toMatchObject({ kind: 'guest', subtitle: 'Sr. Developer Relations Engineer · Google', colour: '#4285f4' });
  });

  it('leaves out whoever is already on the event', () => {
    const onIt: EventHost = { kind: 'guest', personId: ALEX.id, name: ALEX.name, subtitle: null, pictureUrl: null, colour: null };

    expect(guestChoices([MUBIN, ALEX], [GOOGLE], [onIt], '').map((host) => host.name)).toEqual(['Mubin Qureshi']);
  });
});

describe('teamChoices', () => {
  it('offers team members alphabetically, with their role', () => {
    const choices = teamChoices([MICHELLE, DAVID], [], '');

    expect(choices.map((host) => host.name)).toEqual(['David Zhao', 'Michelle Chala']);
    expect(choices[0]).toMatchObject({ kind: 'team', subtitle: 'Software Engineer', colour: null });
  });

  it('narrows by name, whatever the case', () => {
    expect(teamChoices([MICHELLE, DAVID], [], ' CHAL ').map((host) => host.name)).toEqual(['Michelle Chala']);
  });

  it("doesn't count a guest with the same id as the team member already on the event", () => {
    const sameIdGuest: EventHost = { kind: 'guest', personId: DAVID.id, name: 'Someone else', subtitle: null, pictureUrl: null, colour: null };

    expect(teamChoices([DAVID], [sameIdGuest], '').map((host) => host.name)).toEqual(['David Zhao']);
  });
});
