import type { Guest } from '../../src/types/guest';
import { speakersAt } from '../../src/types/speakers';

const MTP = '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b';
const HACK_NIGHT = '7e8f9a0b-1c2d-4e3f-9a4b-5c6d7e8f9a0b';
const SOCIAL = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

function guest(id: string, name: string): Guest {
  return { id, name, title: null, companyId: null, picturePath: null, pictureUrl: null, linkUrl: null };
}
const ALEX = guest('6e5d4c3b-2a1f-4e0d-9c8b-7a6f5e4d3c2b', 'Alex Astrum');
const STEPHANIE = guest('5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a', 'Stephanie Yee');
const MUBIN = guest('7f6e5d4c-3b2a-4f1e-8d9c-0b1a2c3d4e5f', 'Mubin Qureshi');
const GUESTS = [ALEX, MUBIN, STEPHANIE];
const LINKS = [
  { eventId: MTP, guestId: STEPHANIE.id },
  { eventId: MTP, guestId: ALEX.id },
  { eventId: HACK_NIGHT, guestId: MUBIN.id },
];

describe('speakersAt', () => {
  it("offers only the event's speakers, in the guests' order", () => {
    expect(speakersAt([MTP], GUESTS, LINKS)).toEqual({ status: 'ready', guests: [ALEX, STEPHANIE] });
  });

  it('offers the speakers of every event in a selection', () => {
    expect(speakersAt([MTP, HACK_NIGHT, MTP], GUESTS, LINKS)).toEqual({ status: 'ready', guests: GUESTS });
  });

  it('ignores photos with no event when others have one', () => {
    expect(speakersAt([null, HACK_NIGHT], GUESTS, LINKS)).toEqual({ status: 'ready', guests: [MUBIN] });
  });

  it('asks for an event first when no photo has one', () => {
    expect(speakersAt([null], GUESTS, LINKS)).toEqual({ status: 'no-event' });
    expect(speakersAt([], GUESTS, LINKS)).toEqual({ status: 'no-event' });
  });

  it('says the event has no speakers yet', () => {
    expect(speakersAt([SOCIAL], GUESTS, LINKS)).toEqual({ status: 'none-yet' });
  });
});
