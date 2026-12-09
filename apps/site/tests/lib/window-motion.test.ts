import { describe, expect, it } from 'vitest';
import { flight, STAY } from '../../src/lib/window-motion';
import { weekStrip } from '../../src/lib/week-strip';

describe('a window’s move', () => {
  it('moves and stretches a window from where it is drawn onto another box', () => {
    const window = { left: 100, top: 50, width: 400, height: 200 };
    const dockButton = { left: 300, top: 600, width: 40, height: 40 };
    expect(flight(window, dockButton)).toEqual({ translate: '200px 550px', scale: '0.1 0.2' });
  });

  it('stays put for a window with no size, which has nowhere to grow from', () => {
    expect(flight({ left: 0, top: 0, width: 0, height: 0 }, { left: 5, top: 5, width: 5, height: 5 })).toEqual(STAY);
  });
});

describe('next-up.ics’s week strip', () => {
  it('lays out the event’s week from Sunday, marking the event and today', () => {
    const week = weekStrip('2026-11-19', '2026-11-17');
    expect(week.map((day) => `${day.letter}${day.day}`)).toEqual(['S15', 'M16', 'T17', 'W18', 'T19', 'F20', 'S21']);
    expect(week.filter((day) => day.isEvent).map((day) => day.date)).toEqual(['2026-11-19']);
    expect(week.filter((day) => day.isToday).map((day) => day.date)).toEqual(['2026-11-17']);
  });

  it('crosses into the next month, and marks no today outside the week', () => {
    const week = weekStrip('2026-12-31', '2026-11-01');
    expect(week.at(-1)?.date).toBe('2027-01-02');
    expect(week.some((day) => day.isToday)).toBe(false);
  });
});
