import { checkinStatus } from '../../../src/components/checkin/checkin-status';

const EVENING = new Date('2026-12-10T23:00:00Z'); // 6pm Thursday in Toronto

describe('checkinStatus', () => {
  it('is green only while check-in is open', () => {
    expect(checkinStatus({ kind: 'open', closesAt: '2026-12-11T03:00:00+00:00' }, EVENING)).toEqual({
      live: true,
      text: 'Check-in open · closes 10:00 PM',
      phoneText: 'Open · closes 10:00 PM',
    });
  });

  it('says it has closed once the event has ended', () => {
    expect(checkinStatus({ kind: 'over' }, EVENING)).toEqual({
      live: false,
      text: 'Closed, the event has ended',
      phoneText: 'Closed, event ended',
    });
  });

  it('says when it opens, with the day when that is not today', () => {
    expect(checkinStatus({ kind: 'before', opensAt: '2026-12-17T23:45:00+00:00' }, EVENING)).toEqual({
      live: false,
      text: 'Check-in opens Thu, Dec 17 at 6:45 PM',
      phoneText: 'Opens Thu, Dec 17 at 6:45 PM',
    });
  });

  it('says it is off, or waiting for a start time', () => {
    expect(checkinStatus({ kind: 'off' }, EVENING).phoneText).toBe('Off');
    expect(checkinStatus({ kind: 'no-start' }, EVENING).phoneText).toBe('Needs a start time');
  });
});
