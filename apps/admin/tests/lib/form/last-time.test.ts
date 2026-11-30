import { earlierEvents } from '../../../src/lib/form/last-time';
import { sampleEvent } from '../../fixtures/events';

describe('the events that can be last time', () => {
  it('are the earlier ones, the same kind first, newest first', () => {
    const review = (title: string, date: string) => sampleEvent({ id: crypto.randomUUID(), title, date, category: 'review' });
    const social = sampleEvent({ id: crypto.randomUUID(), title: 'Games night', date: '2026-11-01', category: 'social' });
    const events = [review('Midterm review', '2026-10-15'), social, review('Final review', '2026-12-05'), review('Quiz review', '2026-11-05')];
    const current = { id: crypto.randomUUID(), date: '2026-12-01', category: 'review' as const };

    expect(earlierEvents(current, events).map((event) => event.title)).toEqual(['Quiz review', 'Midterm review', 'Games night']);
  });
});
