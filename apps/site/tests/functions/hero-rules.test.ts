// The `hero` Edge Function's input rules. The function runs on Deno, which isn't set up here, so its
// plain-TypeScript parts are tested with the site's tests: the site is the page that calls it.
import { describe, expect, it } from 'vitest';
import { MAX_POINTS, readStroke, readVote } from '../../../../supabase/functions/hero/rules.ts';

const OPTION_ID = '0b9c6a2e-4f1d-4c3a-9e8b-7a6d5c4b3a21';

describe('readVote', () => {
  it('reads an option id, in lower case', () => {
    expect(readVote({ optionId: OPTION_ID.toUpperCase() })).toEqual({ ok: true, value: OPTION_ID });
  });

  it.each([undefined, '', 'git-the-basics', 42, `${OPTION_ID}x`])('refuses %j as an option id', (optionId) => {
    expect(readVote({ optionId })).toEqual({ ok: false, problems: ['optionId must be an option id.'] });
  });
});

const PENCIL = { tool: 'pencil', color: 'pink', size: 4, points: [[10, 20], [30, 40], [50, 60]] };

describe('readStroke', () => {
  it('reads a hand-drawn stroke, with its points flattened to x, y, x, y', () => {
    expect(readStroke(PENCIL)).toEqual({
      ok: true,
      value: { tool: 'pencil', color: 'pink', size: 4, points: [10, 20, 30, 40, 50, 60] },
    });
  });

  it('reads a shape from its two corners', () => {
    const read = readStroke({ tool: 'rectangle', color: 'sky', size: 2, points: [[0, 0], [1000, 1000]] });
    expect(read).toEqual({ ok: true, value: { tool: 'rectangle', color: 'sky', size: 2, points: [0, 0, 1000, 1000] } });
  });

  it('reads the eraser with no color, sent as null or left out', () => {
    const eraser = { tool: 'eraser', size: 12, points: [[5, 5]] };
    expect(readStroke(eraser)).toMatchObject({ ok: true, value: { tool: 'eraser', color: null } });
    expect(readStroke({ ...eraser, color: null })).toMatchObject({ ok: true, value: { color: null } });
  });

  it('refuses a color on the eraser, and a missing or unknown color on anything else', () => {
    expect(readStroke({ tool: 'eraser', color: 'pink', size: 12, points: [[5, 5]] })).toEqual({
      ok: false,
      problems: ['the eraser has no color.'],
    });
    expect(readStroke({ ...PENCIL, color: undefined })).toMatchObject({ ok: false });
    expect(readStroke({ ...PENCIL, color: 'red' })).toEqual({
      ok: false,
      problems: ['color must be one of pink, orange, yellow, blue, sky, white.'],
    });
  });

  it('refuses an unknown tool without looking at its points', () => {
    expect(readStroke({ ...PENCIL, tool: 'spray' })).toEqual({
      ok: false,
      problems: ['tool must be one of pencil, brush, eraser, rectangle, circle, line, arrow.'],
    });
  });

  it.each([0, 25, 2.5, '4'])('refuses %j as a size', (size) => {
    expect(readStroke({ ...PENCIL, size })).toEqual({
      ok: false,
      problems: ['size must be a whole number from 1 to 24.'],
    });
  });

  it('refuses a shape without exactly two points', () => {
    expect(readStroke({ tool: 'arrow', color: 'white', size: 3, points: [[1, 1], [2, 2], [3, 3]] })).toEqual({
      ok: false,
      problems: ['a shape has exactly 2 points.'],
    });
  });

  it('takes up to the most points a stroke may have, and refuses none or more', () => {
    const points = (count: number) => Array.from({ length: count }, (_, index) => [index % 1000, 0]);
    expect(readStroke({ ...PENCIL, points: points(MAX_POINTS) })).toMatchObject({ ok: true });
    for (const count of [0, MAX_POINTS + 1]) {
      expect(readStroke({ ...PENCIL, points: points(count) })).toEqual({
        ok: false,
        problems: [`a stroke has 1 to ${MAX_POINTS} points.`],
      });
    }
  });

  it.each([[[-1, 0]], [[0, 1001]], [[1.5, 0]], [[0]], [[0, 0, 0]], ['0,0'], [['1', '2']]])(
    'refuses %j as a point',
    (point) => {
      expect(readStroke({ ...PENCIL, points: [[0, 0], point] })).toEqual({
        ok: false,
        problems: ['each point is [x, y], whole numbers from 0 to 1000.'],
      });
    },
  );

  it('refuses points that are not a list, with every other problem at once', () => {
    expect(readStroke({ tool: 'brush', color: 'red', size: 0, points: 'scribble' })).toEqual({
      ok: false,
      problems: [
        'color must be one of pink, orange, yellow, blue, sky, white.',
        'size must be a whole number from 1 to 24.',
        'points must be a list of [x, y] pairs.',
      ],
    });
  });
});
