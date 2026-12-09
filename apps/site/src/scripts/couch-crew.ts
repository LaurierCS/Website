/**
 * The mascots on the couch beside the team credits. Each time the credits light a new group of names
 * (`GROUP_LIT`), one of them reacts a moment later, never the same one twice in a row: a heart floats up over their
 * head, they dip into the popcorn and kernels fly out of the bucket, or they hop in their seat. When the
 * presidents' concert starts (`CONCERT_START`) they jump off the couch one after another, turn round and run off
 * the right of the screen, done before the music drops; when it's over (`CONCERT_END`) they run back in from the
 * right, facing left, and hop back into their seats. With reduced motion they just watch (the concert never starts then).
 *
 * The couch's pictures are of very different sizes, so the small mascots would show long before the couch they
 * sit on: it stays hidden until every picture in it has loaded, then fades in whole (`data-loading`).
 */
import { gsap } from 'gsap';
import { requiredElement } from '../lib/dom';
import { CONCERT_END, CONCERT_START, GROUP_LIT } from './credits-events';

const REACTIONS = ['heart', 'popcorn', 'hop'] as const;
type Reaction = (typeof REACTIONS)[number];

/** How long after a group lights up the mascot reacts, in seconds: somewhere in between, so it isn't mechanical. */
const REACT_AFTER_S = { least: 0.2, most: 0.5 } as const;
/** The heart: how far it floats up, in pixels, and how long it takes. */
const HEART_RISE_PX = 36;
const HEART_S = 1.2;
/** The dip into the popcorn: how far the mascot leans towards it, and how long the lean takes each way. */
const DIP_DEG = 12;
const DIP_S = 0.25;
/** The kernels: how many fly out, how high and how far to either side they go (in pixels), and their flight. */
const KERNELS = 5;
const KERNEL_RISE_PX = 30;
const KERNEL_SPREAD_PX = 26;
const KERNEL_S = 0.7;
/** The hop: how high, in pixels, and how long the way up takes. */
const HOP_PX = 10;
const HOP_S = 0.16;

/**
 * Off to the concert, all in about 2.5 seconds so they're gone before the drop: the gap between one mascot getting
 * up and the next, front to back (seconds); how high they jump off the couch (pixels) and how long that takes, and
 * the drop to the couch's feet; then the run off the screen, with a bob in each stride (how high, in pixels, and
 * how long one takes). Coming back is the same the other way round.
 */
const LEAVE_STAGGER_S = 0.2;
const JUMP_OFF_PX = 24;
const JUMP_OFF_S = 0.25;
const LAND_S = 0.3;
const RUN_S = 1.6;
const STRIDE_PX = 6;
const STRIDE_S = 0.12;

class CouchCrew extends HTMLElement {
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)');
  private seated: HTMLElement[] = [];
  /** Their trip to the concert or back, while it's under way. */
  private trip: gsap.core.Timeline | null = null;

  connectedCallback(): void {
    this.seated = [...this.querySelectorAll<HTMLElement>('[data-mascot]')];
    this.showWhenLoaded();
    const credits = this.closest('team-credits');
    if (!credits) throw new Error('The couch crew has to sit inside the team credits.');
    let last: HTMLElement | null = null;
    credits.addEventListener(GROUP_LIT, () => {
      if (this.still.matches || this.isAway()) return;
      const others = this.seated.filter((mascot) => mascot !== last);
      const mascot = gsap.utils.random(others);
      last = mascot;
      // A beat after the names light up, the way someone takes a moment to react to what they've just read.
      gsap.delayedCall(gsap.utils.random(REACT_AFTER_S.least, REACT_AFTER_S.most), () =>
        this.react(mascot, gsap.utils.random([...REACTIONS])),
      );
    });
    credits.addEventListener(CONCERT_START, () => this.runOff());
    credits.addEventListener(CONCERT_END, () => this.comeBack());
  }

  /**
   * Hides the couch until its pictures (the couch, the popcorn, and the mascots in their seats) have all loaded, or
   * failed to, so it never shows half built. The runners aren't waited for: they're hidden until the concert.
   */
  private showWhenLoaded(): void {
    const waiting = [...this.querySelectorAll<HTMLImageElement>('img')].filter(
      (picture) => !picture.closest('[data-runner]') && !picture.complete,
    );
    if (waiting.length === 0) return;
    this.toggleAttribute('data-loading', true);
    let left = waiting.length;
    const arrived = () => {
      left -= 1;
      if (left === 0) this.removeAttribute('data-loading');
    };
    for (const picture of waiting) {
      picture.addEventListener('load', arrived, { once: true });
      picture.addEventListener('error', arrived, { once: true });
    }
  }

  /** Whether they've gone off to the concert. */
  private isAway(): boolean {
    return this.hasAttribute('data-running');
  }

  private react(mascot: HTMLElement, reaction: Reaction): void {
    if (this.isAway()) return;
    const body = requiredElement<HTMLElement>(mascot, '[data-body]');
    switch (reaction) {
      case 'heart': {
        const heart = requiredElement<SVGElement>(mascot, '[data-heart]');
        gsap.fromTo(
          heart,
          { y: 0, scale: 0.4, opacity: 1 },
          { y: -HEART_RISE_PX, scale: 1, opacity: 0, duration: HEART_S, ease: 'power1.out' },
        );
        return;
      }
      case 'popcorn':
        gsap
          .timeline()
          .to(body, { rotation: DIP_DEG, duration: DIP_S, ease: 'power2.out' })
          .call(() => this.kernelsFly())
          .to(body, { rotation: 0, duration: DIP_S, ease: 'power2.inOut' }, `+=${DIP_S}`);
        return;
      case 'hop':
        gsap.fromTo(body, { y: 0 }, { y: -HOP_PX, duration: HOP_S, ease: 'power2.out', yoyo: true, repeat: 1 });
        return;
    }
  }

  /** A few kernels pop out of the bucket, arc up and drop away, and are taken off again once they've landed. */
  private kernelsFly(): void {
    const from = requiredElement<HTMLElement>(this, '[data-kernels]');
    for (let count = 0; count < KERNELS; count++) {
      const kernel = document.createElement('span');
      kernel.className = `absolute block size-1.5 ${count % 2 ? 'bg-yellow' : 'bg-print'}`;
      from.append(kernel);
      gsap
        .timeline({ onComplete: () => kernel.remove() })
        .to(kernel, {
          x: gsap.utils.random(-KERNEL_SPREAD_PX, KERNEL_SPREAD_PX),
          rotation: gsap.utils.random(-180, 180),
          duration: KERNEL_S,
          ease: 'none',
        })
        .to(kernel, { y: -gsap.utils.random(KERNEL_RISE_PX / 2, KERNEL_RISE_PX), duration: KERNEL_S / 2 }, 0)
        .to(kernel, { y: 0, opacity: 0, duration: KERNEL_S / 2, ease: 'power2.in' }, KERNEL_S / 2);
    }
  }

  /**
   * Off to the concert, front to back: each jumps up out of their seat, turns round to face right as they come
   * down at the couch's feet, and runs off the right of the screen. The couch stays behind the show, but they run
   * in front of it, so they're seen all the way across.
   */
  private runOff(): void {
    if (this.still.matches) return;
    // Called away again on their way back: straight back to their seats first, then off.
    if (this.isAway()) this.settle();
    this.toggleAttribute('data-running', true);
    const floor = this.getBoundingClientRect().bottom;
    const trip = gsap.timeline();
    this.trip = trip;
    this.frontToBack().forEach(({ body, runner, stride }, order) => {
      gsap.killTweensOf(body);
      // From their seat down to the couch's feet, and from there to past the right of the screen.
      const seat = runner.getBoundingClientRect();
      const leave = gsap
        .timeline()
        .to(body, { y: -JUMP_OFF_PX, duration: JUMP_OFF_S, ease: 'power2.out' })
        .set(body, { autoAlpha: 0 })
        .set(runner, { autoAlpha: 1, y: -JUMP_OFF_PX })
        .to(runner, { y: floor - seat.bottom, duration: LAND_S, ease: 'power2.in' })
        .to(runner, { x: window.innerWidth - seat.left, duration: RUN_S, ease: 'power1.in' })
        .add(this.strides(stride, RUN_S), '<');
      trip.add(leave, order * LEAVE_STAGGER_S);
    });
  }

  /**
   * Back from the concert, the way they went the other way round: in from the right, facing left, along the
   * couch's feet to their seat, and a hop back up into it. One still on their way out turns round where they are;
   * one who never got up just settles back down.
   */
  private comeBack(): void {
    if (!this.isAway()) return;
    this.trip?.kill();
    const floor = this.getBoundingClientRect().bottom;
    const trip = gsap.timeline({ onComplete: () => this.settle() });
    this.trip = trip;
    this.frontToBack().forEach(({ seat, body, runner, stride }, order) => {
      if (body.style.visibility !== 'hidden') {
        trip.to(body, { y: 0, duration: JUMP_OFF_S, ease: 'power2.in' }, 0);
        return;
      }
      const from = seat.getBoundingClientRect();
      const x = Number(gsap.getProperty(runner, 'x'));
      // A full run back takes as long as the run off; one caught partway out has less of the way to come.
      const run = RUN_S * Math.min(1, x / (window.innerWidth - from.left));
      const back = gsap
        .timeline()
        .set(stride, { scaleX: -1 })
        .to(runner, { y: floor - from.bottom, duration: LAND_S / 2, ease: 'power2.in' })
        .to(runner, { x: 0, duration: run, ease: 'power1.out' })
        .add(this.strides(stride, run), '<')
        .to(runner, { y: -JUMP_OFF_PX, duration: LAND_S, ease: 'power2.out' })
        .set(runner, { autoAlpha: 0 })
        .set(body, { autoAlpha: 1, y: -JUMP_OFF_PX })
        .to(body, { y: 0, duration: JUMP_OFF_S, ease: 'power2.in' });
      trip.add(back, order * LEAVE_STAGGER_S);
    });
  }

  /** Everyone in their seats at once, the runners put away and nothing left over from a trip. */
  private settle(): void {
    this.trip?.kill();
    this.trip = null;
    const parts = this.frontToBack().flatMap(({ body, runner, stride }) => [body, runner, stride]);
    gsap.killTweensOf(parts);
    gsap.set(parts, { clearProps: 'transform,opacity,visibility' });
    this.removeAttribute('data-running');
  }

  /** The bob in each stride of a run lasting `seconds`. */
  private strides(stride: HTMLElement, seconds: number): gsap.core.Tween {
    return gsap.fromTo(
      stride,
      { y: 0 },
      {
        y: -STRIDE_PX,
        duration: STRIDE_S,
        ease: 'sine.out',
        yoyo: true,
        repeat: Math.max(0, Math.round(seconds / STRIDE_S) - 1),
      },
    );
  }

  /** Each mascot's seat, their picture in it, and their runner, from the front seat back. */
  private frontToBack(): { seat: HTMLElement; body: HTMLElement; runner: HTMLElement; stride: HTMLElement }[] {
    // The front seat is last in the markup.
    return [...this.seated].reverse().map((seat) => {
      const runner = requiredElement<HTMLElement>(this, `[data-runner="${seat.dataset.mascot}"]`);
      return {
        seat,
        body: requiredElement<HTMLElement>(seat, '[data-body]'),
        runner,
        stride: requiredElement<HTMLElement>(runner, '[data-stride]'),
      };
    });
  }
}

customElements.define('couch-crew', CouchCrew);
