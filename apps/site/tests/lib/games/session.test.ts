import { describe, expect, it } from 'vitest';
import type { Game } from '../../../src/lib/games/game';
import { type Controls, makeSession } from '../../../src/lib/games/session';

/** A session of a game that does nothing but note the commands each step was given. */
function sessionWith(keyUp: Controls<number, string>['keyUp']) {
  const given: (readonly string[])[] = [];
  const game: Game<number, string> = {
    width: 100,
    height: 100,
    start: () => 0,
    step: (state, commands) => {
      given.push(commands);
      return state + 1;
    },
    score: (state) => state,
    isOver: () => false,
  };
  const controls: Controls<number, string> = {
    draw: () => undefined,
    key: (key) => (key === 'ArrowDown' ? 'duck' : null),
    pointer: () => null,
    keyUp,
  };
  return { session: makeSession(game, controls, 1), given };
}

describe('a game session', () => {
  it('passes a key let go of to a game that listens for it', () => {
    const { session, given } = sessionWith((key) => (key === 'ArrowDown' ? 'stand' : null));
    expect(session.key('ArrowDown')).toBe(true);
    expect(session.release('ArrowDown')).toBe(true);
    expect(session.release('a')).toBe(false);
    session.step();
    expect(given).toEqual([['duck', 'stand']]);
  });

  it("ignores keys let go of in a game that doesn't listen for them", () => {
    const { session, given } = sessionWith(undefined);
    expect(session.release('ArrowDown')).toBe(false);
    session.step();
    expect(given).toEqual([[]]);
  });
});
