import { afterEach, describe, expect, it, vi } from 'vitest';
import { pauseOffScreen, watchIntersections, type Watch } from '../../src/lib/offscreen-pause';

const clock = { currentTime: 0 } as unknown as AnimationTimeline;
const scroll = { currentTime: 0 } as unknown as AnimationTimeline;

/** An animation as the browser keeps one: its state, its timeline, and pause and play that change the state. */
function animation(playState: AnimationPlayState, timeline: AnimationTimeline = clock) {
  const fake = {
    playState,
    timeline,
    pause: vi.fn(() => {
      fake.playState = 'paused';
    }),
    play: vi.fn(() => {
      fake.playState = 'running';
    }),
  };
  return fake;
}

/** An element holding `animations`, and a watch that lets the test say when it goes on or off screen. */
function setUp(animations: ReturnType<typeof animation>[]) {
  const element = { getAnimations: () => animations } as unknown as Element;
  let change: (onScreen: boolean) => void = () => undefined;
  const watch: Watch = (_element, onChange) => {
    change = onChange;
  };
  pauseOffScreen(element, watch, clock);
  return (onScreen: boolean) => change(onScreen);
}

describe('pausing animations off screen', () => {
  it('pauses the running animations while the element is off screen, and plays them as it comes back', () => {
    const spin = animation('running');
    const screen = setUp([spin]);
    screen(false);
    expect(spin.playState).toBe('paused');
    screen(true);
    expect(spin.playState).toBe('running');
  });

  it('leaves animations tied to the scroll alone', () => {
    const drift = animation('running', scroll);
    setUp([drift])(false);
    expect(drift.pause).not.toHaveBeenCalled();
  });

  it('plays again only what it paused, not one that had finished or that something else paused', () => {
    const finished = animation('finished');
    const held = animation('paused');
    const screen = setUp([finished, held]);
    screen(false);
    screen(true);
    expect(finished.play).not.toHaveBeenCalled();
    expect(held.play).not.toHaveBeenCalled();
  });

  it('doesn’t play an animation that finished while it was off screen', () => {
    const spin = animation('running');
    const screen = setUp([spin]);
    screen(false);
    spin.playState = 'finished';
    screen(true);
    expect(spin.play).not.toHaveBeenCalled();
  });
});

describe('watching elements come on and off screen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('tells each element’s listener through one observer, with a margin', () => {
    let report: (entries: Partial<IntersectionObserverEntry>[]) => void = () => undefined;
    const observe = vi.fn();
    const made = vi.fn();
    class FakeObserver {
      constructor(callback: typeof report, options: IntersectionObserverInit) {
        report = callback;
        made(options);
      }
      observe = observe;
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const watch = watchIntersections('100px');
    const first = {} as Element;
    const second = {} as Element;
    const seen: string[] = [];
    watch(first, (onScreen) => seen.push(`first ${onScreen}`));
    watch(second, (onScreen) => seen.push(`second ${onScreen}`));
    report([
      { target: second, isIntersecting: true },
      { target: first, isIntersecting: false },
    ]);
    expect(made).toHaveBeenCalledOnce();
    expect(made).toHaveBeenCalledWith({ rootMargin: '100px' });
    expect(observe).toHaveBeenCalledTimes(2);
    expect(seen).toEqual(['second true', 'first false']);
  });
});
