// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { play, release } from '../../src/lib/window-play';

const MOTION = { base: 300, fast: 150, spring: 'ease', out: 'ease-out' };

/** An element whose moves are recorded instead of played, as jsdom can't animate. */
function stage() {
  const element = document.createElement('div');
  const played: { options: KeyframeAnimationOptions; cancel: ReturnType<typeof vi.fn> }[] = [];
  element.animate = (_keyframes, options) => {
    const cancel = vi.fn();
    played.push({ options: typeof options === 'object' ? options : {}, cancel });
    return { cancel, finished: Promise.resolve() } as unknown as Animation;
  };
  return { element, played };
}

describe('playing a window’s move', () => {
  it('holds the last frame of a move out, so the window can’t flash back before it is hidden', () => {
    const { element, played } = stage();
    void play(element, { fade: 'out', feel: 'out', speed: 'base' }, MOTION);
    void play(element, { feel: 'out', speed: 'base' }, MOTION);
    expect(played.map((move) => move.options.fill)).toEqual(['forwards', 'none']);
  });

  it('lets a new move take over from the one before', () => {
    const { element, played } = stage();
    void play(element, { fade: 'out', feel: 'out', speed: 'base' }, MOTION);
    void play(element, { fade: 'in', feel: 'spring', speed: 'base' }, MOTION);
    expect(played[0]?.cancel).toHaveBeenCalledOnce();
    expect(played[1]?.cancel).not.toHaveBeenCalled();
  });

  it('lets go of a held last frame on its own, so a minimized window is measured where it rests', () => {
    const { element, played } = stage();
    void play(element, { fade: 'out', feel: 'out', speed: 'base' }, MOTION);
    release(element);
    expect(played[0]?.cancel).toHaveBeenCalledOnce();
    release(element);
    expect(played[0]?.cancel).toHaveBeenCalledOnce();
  });

  it('lands straight away with reduced motion, still letting go of the last move', async () => {
    const { element, played } = stage();
    void play(element, { fade: 'out', feel: 'out', speed: 'base' }, MOTION);
    await play(element, { fade: 'in', feel: 'spring', speed: 'base' }, null);
    expect(played).toHaveLength(1);
    expect(played[0]?.cancel).toHaveBeenCalledOnce();
  });
});
