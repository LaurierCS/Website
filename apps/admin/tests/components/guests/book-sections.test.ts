import { bookSections } from '../../../src/components/guests/book-sections';
import type { Guest, GuestBookLine } from '../../../src/types/guest';

function line(name: string, lastSpoke: string | null): GuestBookLine {
  const guest: Guest = {
    id: crypto.randomUUID(),
    name,
    title: null,
    companyId: null,
    picturePath: null,
    pictureUrl: null,
    linkUrl: null,
  };
  return { guest, company: null, events: lastSpoke ? 1 : 0, photos: 0, lastSpoke };
}

const names = (lines: readonly GuestBookLine[]) => lines.map((one) => one.guest.name);

describe('bookSections', () => {
  it('puts guests on no event apart, in the order given', () => {
    const { waiting } = bookSections([line('Ava', null), line('Ben', '2026-11-19'), line('Cy', null)]);

    expect(names(waiting)).toEqual(['Ava', 'Cy']);
  });

  it('puts everyone else latest talk first, keeping the given order for the same day', () => {
    const { spoken } = bookSections([
      line('Ava', '2025-03-12'),
      line('Ben', '2026-11-19'),
      line('Cy', '2026-11-19'),
      line('Di', '2024-10-02'),
    ]);

    expect(names(spoken)).toEqual(['Ben', 'Cy', 'Ava', 'Di']);
  });
});
