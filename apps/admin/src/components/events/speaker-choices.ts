/**
 * The people an event's speakers are picked from, in the same shape as the speakers already on it: the guests
 * (with their company's name and colour) and the team members, alphabetical. Whoever is already on the event is
 * left out, and a search narrows the list by name. Each group is worked out on its own, so one that fails to load
 * doesn't take the other with it.
 */
import type { Company } from '../../types/company';
import type { EventHost } from '../../types/event-host';
import type { Guest } from '../../types/guest';
import type { TeamMember } from '../../types/team';

/** Guests to offer: not on the event yet, matching `search`, by name. */
export function guestChoices(
  guests: readonly Guest[],
  companies: readonly Company[],
  taken: readonly EventHost[],
  search: string,
): readonly EventHost[] {
  const byId = new Map(companies.map((company) => [company.id, company]));
  return offer(
    guests.map((guest) => {
      const company = guest.companyId ? byId.get(guest.companyId) : undefined;
      return {
        kind: 'guest',
        personId: guest.id,
        name: guest.name,
        subtitle: [guest.title, company?.name].filter(Boolean).join(' · ') || null,
        pictureUrl: guest.pictureUrl,
        colour: company?.colour ?? null,
      };
    }),
    taken,
    search,
  );
}

/** Team members to offer: not on the event yet, matching `search`, by name. */
export function teamChoices(team: readonly TeamMember[], taken: readonly EventHost[], search: string): readonly EventHost[] {
  return offer(
    team.map((member) => ({
      kind: 'team',
      personId: member.id,
      name: member.name,
      subtitle: member.role,
      pictureUrl: member.pictureUrl,
      colour: null,
    })),
    taken,
    search,
  );
}

function offer(hosts: readonly EventHost[], taken: readonly EventHost[], search: string): readonly EventHost[] {
  const words = search.trim().toLowerCase();
  const isTaken = (host: EventHost) => taken.some((other) => other.kind === host.kind && other.personId === host.personId);
  return hosts
    .filter((host) => !isTaken(host) && host.name.toLowerCase().includes(words))
    .toSorted((a, b) => a.name.localeCompare(b.name));
}
