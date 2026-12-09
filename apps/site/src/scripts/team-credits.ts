/**
 * Runs the team credits. Wherever there's room and motion is allowed, the credits roll up slowly and without
 * stopping, like a film's end credits; whichever group is passing the middle is lit, and its prints and its
 * stills from events drop in beside the credits, fading away as the next group reaches the middle (and the
 * credits send `GROUP_LIT`, for the birds on the couch to react to). Once the last group has passed, they rewind
 * quickly to the first and roll again; the groups flashing past on the way back don't count as shown.
 *
 * The wheel never scrolls the credits themselves; it scrolls the page, like anywhere else. Scrolling back up while
 * they're on screen first rolls them back to the first group, and only then moves the page up, so the top of the
 * credits is always seen on the way out; from then on they stay still, so they never roll back down against
 * someone leaving, until the next scroll down or until nobody has scrolled up for a few seconds.
 *
 * Pointing at the names (not the roles beside them) or at a print stops them, so a name can be read or its
 * LinkedIn clicked. They also wait until they're in full view (couch and all; `lib/full-view.ts`, and
 * `scripts/credits-snap.ts` glides the page there), while paused, and while you're on another tab or in another
 * app, so coming back from a LinkedIn finds them where they were. Pointing at a name lifts that person's print, and
 * the other way round.
 *
 * Where the credits can't roll, the contact sheet shows, and its jump bar lights the department you're looking at.
 */
import { gsap } from 'gsap';
import { requiredData, requiredElement } from '../lib/dom';
import { isInFullView } from '../lib/full-view';
import { CREDITS_HOLD, CREDITS_RELEASE, GROUP_LIT } from './credits-events';

/** How fast the credits roll, in pixels a second, and how long they take to slow to a stop or get going again. */
const ROLL_PX_PER_S = 34;
/**
 * How long the first group (the presidents) takes to roll up to the middle, in seconds: the credits start that far
 * below it, so the first names are on screen a little longer before the next group comes.
 */
const FIRST_LEAD_S = 2;
const EASE_S = 0.9;
/** How long the rewind back to the first group takes, in seconds. */
const REWIND_S = 2.4;
/**
 * Scrolling up over the credits: how much of a wheel step rolls them back, the most one step can move them (in
 * pixels), and how much of what's left to move is moved each frame, so it glides rather than jumps.
 */
const WHEEL_SHARE = 0.35;
const WHEEL_STEP_MAX_PX = 40;
const GLIDE_PER_FRAME = 0.15;
/** How long after the last scroll up the credits roll again by themselves, in seconds, if nobody scrolls down. */
const RESUME_AFTER_S = 3;
/**
 * How long a pointer resting on the names or a print keeps the credits still once it stops moving, in seconds:
 * long enough to read a name, short enough that a mouse left in the middle of the screen doesn't stop them for
 * good. Moving it holds them again.
 */
const HOVER_HOLD_S = 4;

class TeamCredits extends HTMLElement {
  connectedCallback(): void {
    this.lightJumpBar();
    this.linkNamesAndPrints();
    this.rollCredits();
  }

  /** The credits roll where there's room and motion is allowed; anywhere else the contact sheet shows. */
  private rollCredits(): void {
    const credits = requiredElement<HTMLElement>(this, '[data-credits]');
    const section = requiredElement<HTMLElement>(this, 'section');
    const track = requiredElement<HTMLElement>(credits, '[data-credits-track]');
    const pause = requiredElement<HTMLButtonElement>(this, '[data-pause]');
    const lines = [...this.querySelectorAll<HTMLElement>('[data-line]')];
    // Each group's prints, on its left and its right.
    const sides = [...this.querySelectorAll<HTMLElement>('[data-group]')];
    // Wide enough for the columns, and tall enough for the stage's smallest height (`--credits-height`) with the
    // header and footer; anything smaller gets the contact sheet, so nobody is cut off.
    const roomy = window.matchMedia('(min-width: 48rem) and (min-height: 49rem)');
    const widest = window.matchMedia('(min-width: 80rem)');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Each group's lines, by group: lit together, and their middle tells when the group is passing the middle.
    const groupLines: HTMLElement[][] = [];
    for (const line of lines) (groupLines[Number(requiredData(line, 'inGroup'))] ??= []).push(line);
    const middleOf = (index: number): number => {
      const ofGroup = groupLines[index];
      const last = ofGroup[ofGroup.length - 1];
      return (ofGroup[0].offsetTop + last.offsetTop + last.offsetHeight) / 2;
    };

    /**
     * Where the credits are (`reel.y`, how far the list is moved up or down), and how fast they roll on their own
     * (`motor.speed`, 1 at full speed, 0 stopped). `first` and `last` are where the list sits with the first, or
     * the last, group in the middle: as far as rolling and wheeling go either way.
     */
    const reel = { y: 0 };
    const motor = { speed: 1 };
    let ends = { first: 0, last: 0 };
    let toMove = 0;
    let rewind: gsap.core.Tween | null = null;
    let running = false;

    let current = -1;
    let paused = false;
    // Held still by something putting on a show over them (CREDITS_HOLD), until it lets go.
    let held = false;
    this.addEventListener(CREDITS_HOLD, () => {
      held = true;
      go();
    });
    this.addEventListener(CREDITS_RELEASE, () => {
      held = false;
      go();
    });
    let onNames = false;
    let onPrint = false;
    let onScreen = false;
    // All of them on screen, couch and all: they only roll then, so nobody sees them start half cut off.
    let inFullView = false;
    // On another tab (like the LinkedIn a name just opened), or in another app, like Discord. The window counts as
    // left once it loses focus, not before, so a page that opens without focus still rolls.
    let unfocused = false;
    // Set once someone starts scrolling back up out of the credits; they don't roll again until the next scroll
    // down, which says they want them back, or until a few seconds pass without scrolling up.
    let leaving = false;
    let resumeLater: gsap.core.Tween | null = null;
    // Each step up pushes the restart back, so they never start rolling while someone is still scrolling up.
    const waitToResume = (): void => {
      resumeLater?.kill();
      resumeLater = gsap.delayedCall(RESUME_AFTER_S, rollAgain);
    };
    const rollAgain = (): void => {
      resumeLater?.kill();
      resumeLater = null;
      if (!leaving) return;
      leaving = false;
      go();
    };
    const rolling = (): boolean => roomy.matches && !still.matches && groupLines.length > 0;
    const away = (): boolean => document.hidden || unfocused;
    const within = (y: number): number => Math.min(ends.first, Math.max(ends.last, y));

    /** Lights group `index`: its lines on the credits, and its prints and stills beside them. */
    const light = (index: number): void => {
      current = index;
      for (const side of sides) {
        const on = Number(requiredData(side, 'group')) === index;
        side.toggleAttribute('data-current', on);
        side.inert = !on;
      }
      groupLines.forEach((ofGroup, at) => {
        for (const line of ofGroup) line.toggleAttribute('data-lit', at === index);
      });
      // Not for the groups flashing past while the credits rewind: that's not a group being shown.
      if (!rewind) this.dispatchEvent(new CustomEvent(GROUP_LIT));
    };

    /** Lights whichever group is passing the middle of the credits. */
    const follow = (): void => {
      const middle = credits.clientHeight / 2 - reel.y;
      let nearest = 0;
      groupLines.forEach((_, index) => {
        if (Math.abs(middleOf(index) - middle) < Math.abs(middleOf(nearest) - middle)) nearest = index;
      });
      if (nearest !== current) light(nearest);
    };

    /** Back to the first group, quickly, like rewinding a reel, then on rolling from there. */
    const rewindToFirst = (): void => {
      toMove = 0;
      rewind = gsap.to(reel, {
        y: ends.first,
        duration: REWIND_S,
        ease: 'power2.inOut',
        onComplete: () => {
          rewind = null;
          // Back at the first group: shown again, once.
          this.dispatchEvent(new CustomEvent(GROUP_LIT));
        },
      });
    };

    /** Each frame: roll on at the motor's speed, glide some of the way the wheel asked for, and draw. */
    const frame = (_time: number, deltaMs: number): void => {
      if (!rewind) {
        const glide = toMove * GLIDE_PER_FRAME;
        toMove -= glide;
        reel.y = within(reel.y - ROLL_PX_PER_S * motor.speed * (deltaMs / 1000) + glide);
        // Rolling on its own past the last group: rewind. Not while someone is wheeling through.
        if (reel.y <= ends.last && motor.speed > 0 && Math.abs(toMove) < 1) rewindToFirst();
      }
      gsap.set(track, { y: reel.y });
      follow();
      holdTouchScroll(onScreen && roomToRollBack() >= 1);
    };

    // While the credits can still roll back, a finger may only scroll the page down: the browser itself refuses
    // to move it up (`pan-down`), so a swipe never escapes past half-rolled credits, and the swipe rolls them back
    // instead (the touch listeners below). It's decided before a swipe starts, which is when the browser reads it.
    let touchHeld = false;
    const holdTouchScroll = (hold: boolean): void => {
      if (hold === touchHeld) return;
      touchHeld = hold;
      document.documentElement.style.touchAction = hold ? 'pan-down pinch-zoom' : '';
    };

    /**
     * The credits roll on their own only while they're in full view, and nobody is reading or has paused them. They
     * never stop dead: they slow down to a stop, and pick up speed again, like a reel winding down and up.
     */
    const go = (): void => {
      const moving =
        rolling() && !paused && !held && !onNames && !onPrint && !leaving && onScreen && inFullView && !away();
      gsap.to(motor, { speed: moving ? 1 : 0, duration: EASE_S, ease: 'power2.out', overwrite: true });
    };

    /**
     * Measures the credits and starts with the first group just below the middle, lit, so there's something to
     * read at once and it stays a moment longer.
     */
    const startRolling = (): void => {
      const height = credits.clientHeight;
      ends = {
        first: height / 2 - middleOf(0) + FIRST_LEAD_S * ROLL_PX_PER_S,
        last: height / 2 - middleOf(groupLines.length - 1),
      };
      rewind?.kill();
      rewind = null;
      toMove = 0;
      reel.y = ends.first;
      if (!running) gsap.ticker.add(frame);
      running = true;
      go();
    };

    /** Rolling or the contact sheet, by screen size and the motion setting; measured again when either changes. */
    const apply = (): void => {
      this.toggleAttribute('data-rolling', rolling());
      if (rolling()) startRolling();
      else if (running) {
        gsap.ticker.remove(frame);
        running = false;
        holdTouchScroll(false);
      }
    };

    pause.addEventListener('click', () => {
      paused = !paused;
      requiredElement(pause, '[data-pause-label]').textContent = requiredData(
        pause,
        paused ? 'playText' : 'pauseText',
      );
      requiredElement(pause, '[data-playing-icon]').classList.toggle('hidden', paused);
      requiredElement(pause, '[data-paused-icon]').classList.toggle('hidden', !paused);
      go();
    });

    /** How far the credits can still roll back before they're at the first group, in pixels. */
    const roomToRollBack = (): number => ends.first - (reel.y + toMove);
    /** Rolls the credits back by up to `px`, in place of the page moving up, and holds them there for a while. */
    const rollBack = (px: number): void => {
      rewind?.kill();
      rewind = null;
      if (!leaving) {
        leaving = true;
        go();
      }
      waitToResume();
      toMove += Math.min(roomToRollBack(), px);
    };

    // Scrolling up anywhere on the page, while the credits are on screen and past the first group, rolls them back
    // toward it instead of moving the page. Listened for on the way down to the page (capture), so the page's
    // smooth scrolling never sees a step the credits took.
    window.addEventListener(
      'wheel',
      (event) => {
        if (!running || !onScreen) return;
        // Scrolling down, even where the page can't move any further, means "carry on".
        if (event.deltaY > 0) {
          rollAgain();
          return;
        }
        if (roomToRollBack() < 1) return;
        event.preventDefault();
        event.stopPropagation();
        rollBack(Math.min(WHEEL_STEP_MAX_PX, -event.deltaY * WHEEL_SHARE));
      },
      { passive: false, capture: true },
    );

    // A finger does the same as the wheel. Dragging down (the page heading up) rolls the credits back first, step
    // for step with the finger, and only then lets the page move; dragging up means "carry on". Done on the touch
    // itself because a phone's own scrolling, once started, won't be put back the way the keyboard's is.
    let touchY: number | null = null;
    window.addEventListener(
      'touchstart',
      (event) => {
        touchY = event.touches[0]?.clientY ?? null;
      },
      { passive: true, capture: true },
    );
    window.addEventListener(
      'touchmove',
      (event) => {
        const y = event.touches[0]?.clientY;
        if (touchY === null || y === undefined) return;
        const dy = y - touchY;
        touchY = y;
        if (!running || !onScreen) return;
        if (dy < 0) {
          rollAgain();
          return;
        }
        if (roomToRollBack() < 1) return;
        // Where the browser can't refuse it up front (Safari has no `pan-down`), the move is cancelled here.
        if (event.cancelable) event.preventDefault();
        rollBack(dy);
      },
      { passive: false, capture: true },
    );

    // Hovering stops them, so a name can be read or a link clicked; the hint beside the pause button says so. A
    // pointer that then sits still lets them roll again after a few seconds; any move holds them again.
    let hoverHold: gsap.core.Tween | null = null;
    const hold = (names: boolean, print: boolean): void => {
      hoverHold?.kill();
      hoverHold = names || print ? gsap.delayedCall(HOVER_HOLD_S, () => hold(false, false)) : null;
      if (names === onNames && print === onPrint) return;
      onNames = names;
      onPrint = print;
      go();
    };
    // The names column: from where the names start to the right edge of the credits, top to bottom, so a name
    // can be read without chasing it. The roles to its left don't stop them.
    const namesStart = (): number => requiredElement(track, '[data-name]').getBoundingClientRect().left;
    credits.addEventListener('pointermove', (event) => {
      hold(event.clientX >= namesStart(), false);
    });
    credits.addEventListener('pointerleave', () => {
      hold(false, false);
    });
    for (const print of this.querySelectorAll<HTMLElement>('[data-group] [data-person]')) {
      print.addEventListener('pointermove', () => {
        hold(false, true);
      });
      print.addEventListener('pointerleave', () => {
        hold(false, false);
      });
    }

    new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting === true;
      go();
    }).observe(credits);
    // Whether they're in full view, checked as the page or the window moves; they start or slow when it changes.
    const checkFullView = (): void => {
      const now = isInFullView(section);
      if (now === inFullView) return;
      inFullView = now;
      go();
    };
    window.addEventListener('scroll', checkFullView, { passive: true });
    window.addEventListener('resize', checkFullView);
    checkFullView();
    // Leaving the page stops the credits at once, so they're where they were when you come back.
    const leaveOrReturn = (): void => {
      if (away()) {
        gsap.killTweensOf(motor);
        motor.speed = 0;
      }
      go();
    };
    // The keyboard behaves like the wheel: moving down means "carry on", and moving up while the credits can still
    // roll back puts the page back where it was and rolls the credits back by the same distance instead (a scroll
    // can't be cancelled, so it's undone).
    //
    // Any other way the page moves up past half-rolled credits (dragging the scrollbar, which a page can't hold
    // back, or a link gliding to a section) sends them back to the first group, like a rewind, and lets the page
    // go. Moving down any way means "carry on", so they're never left standing still.
    let keyScrollAt = -Infinity;
    const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
    // How long after a key press the scrolling it causes is still taken as the keyboard's, in milliseconds.
    const KEY_SCROLL_MS = 600;
    window.addEventListener('keydown', (event) => {
      if (SCROLL_KEYS.has(event.key)) keyScrollAt = performance.now();
    });

    // `holdingAt` marks the scroll the undoing causes, so it isn't taken for someone scrolling.
    let lastScrollY = window.scrollY;
    let holdingAt: number | null = null;
    window.addEventListener(
      'scroll',
      () => {
        const y = window.scrollY;
        if (holdingAt !== null && Math.abs(y - holdingAt) < 1) {
          holdingAt = null;
          return;
        }
        const up = y < lastScrollY;
        const canRollBack = running && onScreen && roomToRollBack() >= 1;
        if (!up) rollAgain();
        else if (canRollBack && performance.now() - keyScrollAt < KEY_SCROLL_MS) {
          rollBack(lastScrollY - y);
          holdingAt = lastScrollY;
          window.scrollTo({ top: lastScrollY, behavior: 'instant' });
          return;
        } else if (canRollBack && !rewind) rewindToFirst();
        lastScrollY = y;
      },
      { passive: true },
    );
    document.addEventListener('visibilitychange', leaveOrReturn);
    window.addEventListener('blur', () => {
      unfocused = true;
      leaveOrReturn();
    });
    window.addEventListener('focus', () => {
      unfocused = false;
      leaveOrReturn();
    });
    // The layout (and the names' size) changes at these sizes, so the credits are measured again; so does any
    // change to the stage's own size, which follows the window's height.
    roomy.addEventListener('change', apply);
    new ResizeObserver(() => {
      if (running) startRolling();
    }).observe(credits);
    widest.addEventListener('change', apply);
    still.addEventListener('change', apply);
    apply();
  }

  /** Pointing at (or focusing) someone's name lifts their print, and the other way round. */
  private linkNamesAndPrints(): void {
    const people = [...this.querySelectorAll<HTMLElement>('[data-line], [data-group] [data-person]')];
    const link = (id: string, on: boolean): void => {
      for (const element of people) {
        if (requiredData(element, 'person') === id) element.toggleAttribute('data-linked', on);
      }
    };
    for (const element of people) {
      const id = requiredData(element, 'person');
      element.addEventListener('pointerenter', () => link(id, true));
      element.addEventListener('pointerleave', () => link(id, false));
      element.addEventListener('focusin', () => link(id, true));
      element.addEventListener('focusout', () => link(id, false));
    }
  }

  /** Lights the department you're looking at on the contact sheet's jump bar, keeping it in view on the bar. */
  private lightJumpBar(): void {
    const jumps = [...this.querySelectorAll<HTMLElement>('[data-jump]')];
    const light = (crew: string): void => {
      for (const jump of jumps) {
        const on = requiredData(jump, 'jump') === crew;
        jump.toggleAttribute('data-current', on);
        if (on) jump.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };
    // A department counts as the one you're looking at once it crosses the middle of the screen.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (isIntersecting && target instanceof HTMLElement) light(requiredData(target, 'crew'));
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    for (const crew of this.querySelectorAll<HTMLElement>('section[data-crew]')) observer.observe(crew);
  }
}

customElements.define('team-credits', TeamCredits);
