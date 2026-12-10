// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

type ScrollOptions = { immediate?: boolean; force?: boolean; onComplete?: () => void };

const scrollTo = vi.fn<(target: Element | number, options: ScrollOptions) => void>();

/**
 * Stands in for Lenis being stopped while a window is open, and for it telling listeners when it starts again; and
 * for a glide: whether one is under way, where it last put the page, and where the page really is.
 */
const lenisState = {
  stopped: false,
  listeners: new Set<() => void>(),
  scrolling: false as false | 'smooth' | 'native',
  animated: 0,
  actual: 0,
};
function startLenis(): void {
  lenisState.stopped = false;
  for (const listener of [...lenisState.listeners]) listener();
}

vi.mock('lenis', () => ({
  default: class {
    scrollTo = scrollTo;
    get isStopped() {
      return lenisState.stopped;
    }
    get isScrolling() {
      return lenisState.scrolling;
    }
    get animatedScroll() {
      return lenisState.animated;
    }
    get actualScroll() {
      return lenisState.actual;
    }
    on(_event: 'scroll', listener: () => void) {
      lenisState.listeners.add(listener);
      return () => lenisState.listeners.delete(listener);
    }
  },
}));

let reducedMotion = false;

// How far the page is from showing a whole section; jsdom lays nothing out to measure it from.
vi.mock('../../src/lib/full-view', () => ({ distanceToFullView: () => 900 }));

beforeAll(async () => {
  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return query.includes('reduce') && reducedMotion;
      },
    }) as MediaQueryList;
  await import('../../src/scripts/smooth-scroll');
});

beforeEach(() => {
  scrollTo.mockReset();
  reducedMotion = false;
  lenisState.stopped = false;
  lenisState.listeners.clear();
  lenisState.scrolling = false;
  lenisState.animated = 0;
  lenisState.actual = 0;
  history.replaceState(null, '', '/');
  document.body.innerHTML = `
    <a id="to-team" href="/#team">Team</a>
    <a id="to-other-page" href="/events/hack-night#team">Hack Night</a>
    <a id="to-nowhere" href="/#gone">Gone</a>
    <section id="team"><h2>The Team</h2></section>`;
});

/** Clicks a link the way a mouse does; `init` adds modifier keys. Returns the click, to see if it was cancelled. */
function click(id: string, init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
  document.getElementById(id)?.dispatchEvent(event);
  return event;
}

describe('a glide from the wheel', () => {
  /** The page scrolled to `actual` while a glide last put it at `animated`. */
  function scrolledMidGlide(animated: number, actual: number) {
    lenisState.scrolling = 'smooth';
    lenisState.animated = animated;
    lenisState.actual = actual;
    window.dispatchEvent(new Event('scroll'));
  }

  it('stops where the page is when something else moves it, like dragging the scroll bar', () => {
    scrolledMidGlide(900, 1076);
    expect(scrollTo).toHaveBeenCalledWith(1076, { immediate: true, force: true });
  });

  it('carries on through its own steps, and leaves scrolling it has no part in alone', () => {
    scrolledMidGlide(900, 901);
    lenisState.scrolling = 'native';
    lenisState.actual = 1500;
    window.dispatchEvent(new Event('scroll'));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('a link to a section of the same page', () => {
  it('scrolls there smoothly instead of jumping, and puts the section in the address', () => {
    const event = click('to-team');

    expect(event.defaultPrevented).toBe(true);
    expect(scrollTo).toHaveBeenCalledWith(
      document.getElementById('team'),
      expect.objectContaining({ immediate: false }),
    );
    expect(location.hash).toBe('#team');
  });

  it('moves keyboard focus to the section once it arrives, without adding it to the Tab order', () => {
    click('to-team');
    scrollTo.mock.calls[0]?.[1].onComplete?.();

    const section = document.getElementById('team');
    expect(document.activeElement).toBe(section);
    expect(section?.getAttribute('tabindex')).toBe('-1');
  });

  it('waits for smooth scrolling to start again when the link is in a window that is closing', () => {
    lenisState.stopped = true;
    click('to-team');
    expect(scrollTo).not.toHaveBeenCalled();
    expect(location.hash).toBe('#team');

    startLenis();
    expect(scrollTo).toHaveBeenCalledOnce();
    expect(scrollTo).toHaveBeenCalledWith(document.getElementById('team'), expect.anything());
  });

  it('jumps straight there with reduced motion on', () => {
    reducedMotion = true;
    click('to-team');

    expect(scrollTo).toHaveBeenCalledWith(
      document.getElementById('team'),
      expect.objectContaining({ immediate: true }),
    );
  });
});

describe('a section that wants to be seen whole', () => {
  beforeEach(() => {
    document.getElementById('team')?.setAttribute('data-land', 'full-view');
  });

  it('is landed in full view by a link, not at its top', () => {
    click('to-team');
    expect(scrollTo).toHaveBeenCalledWith(900, expect.objectContaining({ immediate: false }));
    expect(location.hash).toBe('#team');
  });

  it('is shown whole straight away when the page is opened at it', async () => {
    const { landOpenedSection } = await import('../../src/scripts/smooth-scroll');
    history.replaceState(null, '', '/#team');
    landOpenedSection();
    expect(scrollTo).toHaveBeenCalledWith(900, { immediate: true, force: true });
  });

  it('leaves a page opened at any other section where the browser put it', async () => {
    const { landOpenedSection } = await import('../../src/scripts/smooth-scroll');
    document.getElementById('team')?.removeAttribute('data-land');
    history.replaceState(null, '', '/#team');
    landOpenedSection();
    history.replaceState(null, '', '/#gone');
    landOpenedSection();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('links it leaves to the browser', () => {
  it.each([
    ['a link to another page', 'to-other-page', {}],
    ['a link to a section that is not on the page', 'to-nowhere', {}],
    ['a click that opens a new tab', 'to-team', { ctrlKey: true }],
  ])('%s', (_, id, init) => {
    const event = click(id, init);

    expect(event.defaultPrevented).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('a click another script already handled', () => {
    document.getElementById('to-team')?.addEventListener('click', (event) => event.preventDefault());

    click('to-team');

    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('a glide asked for by another script', () => {
  it('lands on the section the way a link does, then says it has arrived', async () => {
    const { glideTo } = await import('../../src/scripts/smooth-scroll');
    const section = document.getElementById('team');
    if (!section) throw new Error('The section is missing.');
    const arrived = vi.fn();

    glideTo(section, { onArrive: arrived });

    expect(scrollTo).toHaveBeenCalledWith(section, expect.objectContaining({ immediate: false }));
    expect(arrived).not.toHaveBeenCalled();
    scrollTo.mock.calls[0]?.[1].onComplete?.();
    expect(arrived).toHaveBeenCalledOnce();
    // Unlike a link, it leaves the address and the keyboard focus alone.
    expect(location.hash).toBe('');
    expect(document.activeElement).not.toBe(section);
  });
});

describe('a glide to a place on the page, taking its own time', () => {
  it('scrolls to the place, as slowly as it was asked to', async () => {
    const { glideTo } = await import('../../src/scripts/smooth-scroll');
    glideTo(1200, { seconds: 1.8 });
    expect(scrollTo).toHaveBeenCalledWith(1200, expect.objectContaining({ duration: 1.8 }));
  });
});
