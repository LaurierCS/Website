// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONCERT_END, CONCERT_START } from '../../src/scripts/credits-events';

const glideTo = vi.fn<(target: HTMLElement | number, glide?: { onArrive?: () => void; seconds?: number }) => void>();
vi.mock('../../src/scripts/smooth-scroll', () => ({ glideTo }));

const { bringIntoFullView, helpOntoCredits } = await import('../../src/scripts/credits-snap');

/** The screen is 1000px tall and the header ends 80px down, leaving 920px under it. */
const SCREEN_PX = 1000;
const HEADER_PX = 80;
/** The credits are 900px tall, and the couch hangs 20px out of their bottom: 920px in all, just fitting. */
const CREDITS_PX = 900;
const WITH_COUCH_PX = 920;

/** Where the section's top is on screen. */
let sectionTop = 0;
/** Stops the help set up by the last `mount`, so each test has only its own. */
let stop = () => {};

/** The credits on a page, rolling unless said otherwise, `tall` pixels in all with the couch. */
function mount(rolling = true, tall = WITH_COUCH_PX): { credits: HTMLElement; section: HTMLElement } {
  document.body.innerHTML = `
    <header></header>
    <team-credits ${rolling ? 'data-rolling' : ''}><section id="team"></section></team-credits>`;
  const header = document.querySelector('header');
  const credits = document.querySelector<HTMLElement>('team-credits');
  const section = document.querySelector<HTMLElement>('#team');
  if (!header || !credits || !section) throw new Error('The credits fixture is missing.');
  header.getBoundingClientRect = () => DOMRect.fromRect({ y: 0, height: HEADER_PX });
  section.getBoundingClientRect = () => DOMRect.fromRect({ y: sectionTop, height: CREDITS_PX });
  Object.defineProperty(section, 'scrollHeight', { value: tall });
  stop = helpOntoCredits(credits);
  return { credits, section };
}

/** Scrolls the page to `y`, with the section's top ending up `top` pixels down the screen. */
function scrollTo(y: number, top: number): void {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  sectionTop = top;
  window.dispatchEvent(new Event('scroll'));
}

/** Lets the page rest long enough after the last scroll. */
const rest = () => vi.advanceTimersByTime(400);

beforeEach(() => {
  vi.useFakeTimers();
  glideTo.mockReset();
  Object.defineProperty(window, 'innerHeight', { value: SCREEN_PX, configurable: true });
  scrollTo(0, SCREEN_PX);
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('help onto the rolling credits', () => {
  it('glides on until the bottom of the credits, couch and all, meets the bottom of the screen', () => {
    mount();
    // The top is 300px down, so the couch's bottom is 1220px down: 220px below the screen.
    scrollTo(600, 300);
    rest();
    expect(glideTo).toHaveBeenCalledOnce();
    expect(glideTo).toHaveBeenCalledWith(820, { seconds: 1.6 });
  });

  it('helps anyone partway in, even with only the top of the credits on screen', () => {
    mount();
    scrollTo(600, 650);
    rest();
    expect(glideTo).toHaveBeenCalledWith(1170, { seconds: 1.6 });
  });

  it('lets the empty space at the top of the credits go under the header to show the couch', () => {
    const { section } = mount(true, 1000);
    section.style.paddingTop = '96px';
    // 1000px in all, 920px under the header: the top's 96px of space can go under it, so the bottom shows.
    scrollTo(600, 300);
    rest();
    expect(glideTo).toHaveBeenCalledWith(900, { seconds: 1.6 });
  });

  it('never scrolls back up, even on a screen too short for all of the credits', () => {
    mount(true, 1100);
    // The top already under the header, the couch still below the screen: it can't all show, so it's left alone.
    scrollTo(900, 40);
    rest();
    expect(glideTo).not.toHaveBeenCalled();
  });

  it('waits for the scroll to rest, not while it is still going', () => {
    mount();
    scrollTo(600, 300);
    vi.advanceTimersByTime(300);
    scrollTo(650, 250);
    vi.advanceTimersByTime(300);
    expect(glideTo).not.toHaveBeenCalled();
    rest();
    expect(glideTo).toHaveBeenCalledOnce();
  });

  it('leaves the page alone after a scroll up', () => {
    mount();
    scrollTo(700, 200);
    scrollTo(650, 250);
    rest();
    expect(glideTo).not.toHaveBeenCalled();
  });

  it('leaves someone only passing the top of the credits alone', () => {
    mount();
    scrollTo(300, 750);
    rest();
    expect(glideTo).not.toHaveBeenCalled();
  });

  it('does nothing once the credits are in full view, or scrolled past', () => {
    mount();
    scrollTo(920, SCREEN_PX - WITH_COUCH_PX);
    rest();
    scrollTo(1200, -200);
    rest();
    expect(glideTo).not.toHaveBeenCalled();
  });

  it('never helps onto the contact sheet, where the credits do not roll', () => {
    mount(false);
    scrollTo(600, 300);
    rest();
    expect(glideTo).not.toHaveBeenCalled();
  });

  it('keeps still while the concert is on, and helps again once it is over', () => {
    const { credits } = mount();
    credits.dispatchEvent(new Event(CONCERT_START));
    scrollTo(600, 300);
    rest();
    expect(glideTo).not.toHaveBeenCalled();
    credits.dispatchEvent(new Event(CONCERT_END));
    scrollTo(620, 280);
    rest();
    expect(glideTo).toHaveBeenCalledOnce();
  });

  it('helps every time someone stops partway in on the way down, after going back up too', () => {
    mount();
    scrollTo(600, 300);
    rest();
    // Back up a little and left there: no help, they're heading up.
    scrollTo(500, 400);
    rest();
    expect(glideTo).toHaveBeenCalledOnce();
    // Down again and stopped partway: helped again.
    scrollTo(550, 350);
    rest();
    expect(glideTo).toHaveBeenCalledTimes(2);
  });
});

describe('bringing the credits into full view (for the concert)', () => {
  it('glides there and then says so, up or down', () => {
    const { section } = mount();
    const there = vi.fn();
    scrollTo(600, 300);
    bringIntoFullView(section, there);
    expect(glideTo).toHaveBeenLastCalledWith(820, { onArrive: there });
    // Scrolled too far down, with the top under the header: back up until it shows.
    scrollTo(1000, 20);
    bringIntoFullView(section, there);
    expect(glideTo).toHaveBeenLastCalledWith(940, { onArrive: there });
    expect(there).not.toHaveBeenCalled();
  });

  it('says it is there straight away when the credits are already in full view', () => {
    const { section } = mount();
    const there = vi.fn();
    scrollTo(900, SCREEN_PX - WITH_COUCH_PX);
    glideTo.mockReset();
    bringIntoFullView(section, there);
    expect(there).toHaveBeenCalledOnce();
    expect(glideTo).not.toHaveBeenCalled();
  });
});
