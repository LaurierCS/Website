// @vitest-environment jsdom
import { gsap } from 'gsap';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CONCERT_END, CONCERT_START } from '../../src/scripts/credits-events';

let reducedMotion = false;

beforeAll(async () => {
  // The tests drive GSAP's clock themselves, so nothing moves between them on its own.
  gsap.ticker.sleep();
  clock = gsap.ticker.time;
  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return query.includes('reduce') && reducedMotion;
      },
    }) as MediaQueryList;
  await import('../../src/scripts/couch-crew');
});

/** Seat and runner markup as `CouchCrew.astro` renders it, for each mascot, back to front. */
function seat(mascot: string, bottom: number): string {
  return `
    <div data-mascot="${mascot}" style="bottom: ${bottom}%">
      <svg data-heart></svg>
      <img data-body alt="" />
    </div>`;
}
function runner(mascot: string): string {
  return `<div data-runner="${mascot}" class="invisible"><img data-stride alt="" /></div>`;
}

/**
 * A couch in the credits, as the page has it. `loading` pictures (the couch's own, the seated mascots' and the
 * runners' are matched by selector) haven't arrived yet when the couch is put on the page.
 */
function mount(loading: string[] = []): { credits: HTMLElement; couch: HTMLElement } {
  const page = document.createElement('template');
  page.innerHTML = `
    <team-credits>
      <couch-crew>
        <img data-couch alt="" />
        ${seat('krill', 58)}${seat('coco', 46)}${seat('doug', 32)}
        <span data-kernels></span>
        ${runner('krill')}${runner('coco')}${runner('doug')}
      </couch-crew>
    </team-credits>`;
  for (const selector of loading) {
    for (const picture of page.content.querySelectorAll(selector)) {
      Object.defineProperty(picture, 'complete', { value: false });
    }
  }
  document.body.replaceChildren(page.content);
  const credits = document.querySelector<HTMLElement>('team-credits');
  const couch = document.querySelector<HTMLElement>('couch-crew');
  if (!credits || !couch) throw new Error('The couch fixture is missing.');
  return { credits, couch };
}

/** GSAP's clock, moved on by the tests rather than by the browser's frames. */
let clock = 0;
/** Moves every GSAP animation on by `seconds`, as if that much time had passed. */
function wait(seconds: number): void {
  clock += seconds;
  gsap.updateRoot(clock);
}

const all = (root: ParentNode, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];

const strideOf = (runner: HTMLElement) => all(runner, '[data-stride]')[0];

/** Everyone back in their seat, and the runners hidden again by their own class with nothing left from the run. */
function expectSeated(couch: HTMLElement): void {
  expect(couch.hasAttribute('data-running')).toBe(false);
  for (const body of all(couch, '[data-body]')) {
    expect(body.style.visibility).toBe('');
    expect(body.style.transform).toBe('');
  }
  for (const one of all(couch, '[data-runner], [data-stride]')) {
    expect(one.style.visibility).toBe('');
    expect(one.style.transform).toBe('');
  }
}

beforeEach(() => {
  reducedMotion = false;
});

describe('couch-crew', () => {
  it('runs everyone off the couch when the concert starts, all gone within the build-up', () => {
    const { credits, couch } = mount();
    credits.dispatchEvent(new Event(CONCERT_START));
    expect(couch.hasAttribute('data-running')).toBe(true);
    wait(3);
    for (const body of all(couch, '[data-body]')) expect(body.style.visibility).toBe('hidden');
    for (const one of all(couch, '[data-runner]')) {
      expect(one.style.visibility).toBe('inherit');
      expect(gsap.getProperty(one, 'x')).toBeGreaterThan(0);
    }
  });

  it("lands them at the couch's feet to run", () => {
    const { credits, couch } = mount();
    // jsdom lays everything out at 0, so the seats and the couch's feet are level: no drop.
    credits.dispatchEvent(new Event(CONCERT_START));
    wait(3);
    for (const one of all(couch, '[data-runner]')) expect(gsap.getProperty(one, 'y')).toBe(0);
  });

  it('runs them back in from the right, facing left, once the concert is over', () => {
    const { credits, couch } = mount();
    credits.dispatchEvent(new Event(CONCERT_START));
    wait(3);
    const out = all(couch, '[data-runner]').map((one) => Number(gsap.getProperty(one, 'x')));
    credits.dispatchEvent(new Event(CONCERT_END));
    wait(1);
    expect(couch.hasAttribute('data-running')).toBe(true);
    all(couch, '[data-runner]').forEach((one, index) => {
      const x = Number(gsap.getProperty(one, 'x'));
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(out[index]);
      expect(gsap.getProperty(strideOf(one), 'scaleX')).toBe(-1);
    });
  });

  it('hops them back into their seats at the end of the run back, with nothing left over', () => {
    const { credits, couch } = mount();
    credits.dispatchEvent(new Event(CONCERT_START));
    wait(3);
    credits.dispatchEvent(new Event(CONCERT_END));
    wait(3);
    expectSeated(couch);
  });

  it('turns round where they are when the concert ends halfway through the run off', () => {
    const { credits, couch } = mount();
    credits.dispatchEvent(new Event(CONCERT_START));
    wait(0.5);
    credits.dispatchEvent(new Event(CONCERT_END));
    wait(2);
    expectSeated(couch);
  });

  it('sets off again from their seats when a concert starts on their way back', () => {
    const { credits, couch } = mount();
    credits.dispatchEvent(new Event(CONCERT_START));
    wait(3);
    credits.dispatchEvent(new Event(CONCERT_END));
    wait(1);
    credits.dispatchEvent(new Event(CONCERT_START));
    for (const one of all(couch, '[data-stride]')) expect(gsap.getProperty(one, 'scaleX')).toBe(1);
    wait(3);
    expect(couch.hasAttribute('data-running')).toBe(true);
    for (const body of all(couch, '[data-body]')) expect(body.style.visibility).toBe('hidden');
  });

  it('stays seated with reduced motion', () => {
    reducedMotion = true;
    const { credits, couch } = mount();
    credits.dispatchEvent(new Event(CONCERT_START));
    wait(3);
    expect(couch.hasAttribute('data-running')).toBe(false);
    for (const body of all(couch, '[data-body]')) expect(body.style.visibility).toBe('');
  });

  it('ignores the end of a concert they never left for', () => {
    reducedMotion = true;
    const { credits, couch } = mount();
    credits.dispatchEvent(new Event(CONCERT_END));
    wait(1);
    for (const body of all(couch, '[data-body]')) expect(body.style.opacity).toBe('');
  });

  it('shows the couch straight away when its pictures are already there', () => {
    const { couch } = mount();
    expect(couch.hasAttribute('data-loading')).toBe(false);
  });

  it('keeps the couch hidden until every picture in it has loaded or failed, then shows it whole', () => {
    const { couch } = mount(['[data-couch]', '[data-body]']);
    expect(couch.hasAttribute('data-loading')).toBe(true);
    const [first, ...rest] = all(couch, '[data-couch], [data-body]');
    first?.dispatchEvent(new Event('error'));
    for (const picture of rest.slice(1)) picture.dispatchEvent(new Event('load'));
    // One mascot still on its way.
    expect(couch.hasAttribute('data-loading')).toBe(true);
    rest[0]?.dispatchEvent(new Event('load'));
    expect(couch.hasAttribute('data-loading')).toBe(false);
  });

  it("doesn't wait for the runners, who stay hidden until the concert", () => {
    const { couch } = mount(['[data-stride]']);
    expect(couch.hasAttribute('data-loading')).toBe(false);
  });
});
