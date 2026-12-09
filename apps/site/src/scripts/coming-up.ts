/**
 * Brings "Coming up" to life. The first time it comes into view, the event days light up (CSS, staggered from
 * `components/events/print-timing.ts`) and the ticket booth prints the tickets: the booth judders and its slot
 * glows, each ticket feeds out of the slot in little jerks and drops onto the pile, and once they are all down
 * Krill walks over to the booth's right end and leans in as the "Next up" stamp slams onto the first, as if
 * Krill stamped it. Pointing at, or focusing, a ticket or its day lifts the other one too. The arrows step between
 * months. Clicking another event's day reprints its ticket on top of the pile (one short feed, the three sliding
 * down and fading back); picking another day swaps it, and the same day again or "Back to what's next" feeds it
 * back into the slot. With reduced motion everything is simply there, and swaps are instant.
 */
import { gsap } from 'gsap';
import {
  DROP_S,
  FEED_S,
  FEED_STEPS,
  KRILL_LEAN_DEG,
  KRILL_WADDLE_S,
  KRILL_WALK_S,
  PILE_SHIFT_S,
  PRINT_START_S,
  REPRINT_S,
  REPRINT_STEPS,
} from '../components/events/print-timing';
import { requiredData, requiredElement } from '../lib/dom';

/** How far the booth judders sideways while it prints, and how fast. */
const JUDDER_PX = 1.5;
const JUDDER_S = 0.05;
const JUDDERS = Math.round(FEED_S / JUDDER_S) - 1;
/** How far Krill rocks from side to side, waddling to the stamp, in degrees. */
const KRILL_WADDLE_DEG = 6;

class ComingUp extends HTMLElement {
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** The entrance's printing, once it has started. */
  private entrance: gsap.core.Timeline | null = null;
  /** Starts the entrance straight away; set only while it waits for the pile to come into view. */
  private startEntrance: (() => void) | null = null;

  connectedCallback(): void {
    this.stepMonths();
    this.linkTicketsAndDays();
    this.playEntrance();
    this.reprintOnRequest();
  }

  /** Shows one month at a time, starting on the one the page opens on; each month's arrows move to the next one. */
  private stepMonths(): void {
    const months = [...this.querySelectorAll<HTMLElement>('[data-month]')];
    let current = months.findIndex((month) => !month.classList.contains('hidden'));
    for (const button of this.querySelectorAll<HTMLButtonElement>('[data-month-step]')) {
      const step = Number(button.dataset.monthStep);
      // The arrows are disabled at the first and last month, so a step always lands on a month.
      button.addEventListener('click', () => {
        months[current].classList.add('hidden');
        current += step;
        const month = months[current];
        month.classList.remove('hidden');
        // The pressed arrow was hidden with its month; keep keyboard focus on the same arrow in the new one.
        requiredElement<HTMLButtonElement>(month, `[data-month-step="${step}"]`).focus();
      });
    }
    // The arrows only work with this script, so they show only once it runs.
    this.toggleAttribute('data-live', true);
  }

  /**
   * Pointing at (or focusing) a ticket lifts its day on the calendar, and the other way round. Clicking a day jumps
   * to its ticket only when the ticket is off screen (on a phone, below the calendar); when it's already in view
   * (beside the calendar on a computer) the page stays put and the ticket is simply lifted.
   */
  private linkTicketsAndDays(): void {
    const linked = [...this.querySelectorAll<HTMLElement>('[data-event], [data-event-day]')];
    const idOf = (element: HTMLElement): string | undefined => element.dataset.event ?? element.dataset.eventDay;
    const setLinked = (id: string | undefined, on: boolean): void => {
      for (const element of linked) if (idOf(element) === id) element.toggleAttribute('data-linked', on);
    };
    for (const element of linked) {
      element.addEventListener('pointerenter', () => setLinked(idOf(element), true));
      element.addEventListener('pointerleave', () => setLinked(idOf(element), false));
      element.addEventListener('focusin', () => setLinked(idOf(element), true));
      element.addEventListener('focusout', () => setLinked(idOf(element), false));
    }
    for (const day of this.querySelectorAll<HTMLAnchorElement>('a[data-event-day]')) {
      day.addEventListener('click', (event) => {
        const ticket = this.querySelector<HTMLElement>(`[data-event="${requiredData(day, 'eventDay')}"]`);
        const box = ticket?.getBoundingClientRect();
        if (box && box.top >= 0 && box.bottom <= window.innerHeight) event.preventDefault();
      });
    }
  }

  /** Lights the days and prints the tickets the first time the tickets' spot comes into view. */
  private playEntrance(): void {
    const list = this.querySelector<HTMLElement>('[data-printed-tickets]');
    const tickets = list ? [...list.querySelectorAll<HTMLElement>('[data-event]')] : [];

    // Without motion there is nothing to play: start in the finished state.
    if (this.still || !list || tickets.length === 0) {
      for (const flag of ['data-ready', 'data-shown', 'data-settled']) this.toggleAttribute(flag, true);
      return;
    }

    // Each ticket waits up inside the slot (above the list's clipped top edge), straight, and the stamp waits
    // unseen; only then are the tickets shown, so none flashes in its final place first.
    for (const ticket of tickets) gsap.set(ticket, { y: -(ticket.offsetTop + ticket.offsetHeight), rotation: 0 });
    const stamp = this.querySelector<HTMLElement>('[data-stamp]');
    if (stamp) gsap.set(stamp, { opacity: 0 });
    this.toggleAttribute('data-ready', true);

    // Watches the ticket pile rather than the whole section: on a short screen (a phone held sideways) the section
    // is taller than the screen can ever show a good share of, and the tickets would never print.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) this.startEntrance?.();
      },
      { threshold: 0.25 },
    );
    this.startEntrance = () => {
      observer.disconnect();
      this.startEntrance = null;
      this.toggleAttribute('data-shown', true);
      this.entrance = this.print(tickets, stamp);
    };
    observer.observe(list);
  }

  /** Skips to the end of the entrance, so a reprint never lands on a pile that is still being printed. */
  private finishEntrance(): void {
    this.startEntrance?.();
    this.entrance?.progress(1);
  }

  /** The booth prints each ticket in turn, then stamps the first. */
  private print(tickets: readonly HTMLElement[], stamp: HTMLElement | null): gsap.core.Timeline {
    const booth = requiredElement<HTMLElement>(this, '[data-booth]');
    const timeline = gsap.timeline({
      delay: PRINT_START_S,
      // The tickets keep the angle they landed at; hovering grows them where they lie (an inner layer does it).
      onComplete: () => this.toggleAttribute('data-settled', true),
    });

    for (const ticket of tickets) {
      timeline
        .call(() => this.toggleAttribute('data-printing', true))
        // Out of the slot until its top edge is just clear of it, in jerks, while the booth judders.
        .to(ticket, { y: -ticket.offsetTop, duration: FEED_S, ease: `steps(${FEED_STEPS})` })
        .to(booth, { x: JUDDER_PX, duration: JUDDER_S, repeat: JUDDERS, yoyo: true }, '<')
        .set(booth, { x: 0 })
        .call(() => this.toggleAttribute('data-printing', false))
        // Then it drops onto the pile, turning to its resting angle as it falls, and bounces to a stop.
        .to(ticket, { y: 0, rotation: Number(ticket.dataset.tilt), duration: DROP_S, ease: 'bounce.out' });
    }

    if (stamp) {
      // Krill walks from the booth's left end to its right end, waddling, to bring the stamp down.
      const krill = requiredElement<HTMLElement>(this, '[data-booth-krill]');
      const walk = booth.offsetWidth - krill.offsetWidth - 2 * krill.offsetLeft;
      timeline
        .to(krill, { x: walk, duration: KRILL_WALK_S, ease: 'power1.inOut' }, '+=0.1')
        .fromTo(
          krill,
          { rotation: -KRILL_WADDLE_DEG },
          {
            rotation: KRILL_WADDLE_DEG,
            duration: KRILL_WADDLE_S,
            ease: 'sine.inOut',
            yoyo: true,
            repeat: Math.round(KRILL_WALK_S / KRILL_WADDLE_S) - 1,
          },
          '<',
        )
        // Swap the walk's offset, measured at today's width, for a spot pinned to the booth's right end, so Krill
        // stays on the booth if the screen is resized afterwards.
        .set(krill, { rotation: 0, x: 0 })
        .call(() => krill.toggleAttribute('data-at-stamp', true), [], '<')
        .addLabel('stamp', '+=0.15')
        // Krill leans in as the stamp lands, then rocks back upright.
        .to(krill, { rotation: KRILL_LEAN_DEG, duration: 0.2, ease: 'power2.in' }, 'stamp')
        .to(krill, { rotation: 0, duration: 0.45, ease: 'back.out(2)' }, 'stamp+=0.3');
      // Like the admin's stamps: in big and tilted, a little too small on impact, a bounce, then settled at the
      // same 11° its CSS gives it without motion (GSAP takes over the CSS angle, so it is set here in full). The
      // ticket under it gives a little as it lands.
      timeline
        .fromTo(
          stamp,
          { opacity: 0, scale: 2.6, rotation: 28 },
          {
            keyframes: [
              { opacity: 0.65, scale: 0.9, rotation: 9, duration: 0.24, ease: 'power2.in' },
              { scale: 1.05, rotation: 12, duration: 0.09 },
              { scale: 1, rotation: 11, duration: 0.08 },
            ],
          },
          'stamp',
        )
        .to(tickets[0], { y: 3, duration: 0.06, yoyo: true, repeat: 1 }, '<0.22');
    }
    return timeline;
  }

  /**
   * Clicking another event's day reprints its ticket on top of the pile. There is at most one reprint out: picking
   * another day prints the new one on top while the old one fades and drops away. The same day again, or "Back to
   * what's next", feeds it back into the slot and the pile slides back up.
   */
  private reprintOnRequest(): void {
    const list = this.querySelector<HTMLElement>('[data-printed-tickets]');
    if (!list) return;
    const pile = [...list.querySelectorAll<HTMLElement>(':scope > li')];
    const days = [...this.querySelectorAll<HTMLButtonElement>('[data-reprint-day]')];
    const back = requiredElement<HTMLButtonElement>(this, '[data-reprint-back]');
    const area = requiredElement<HTMLElement>(this, '[data-booth-area]');
    let out: Readonly<{ id: string; item: HTMLElement }> | null = null;
    // The swap still playing; the next click finishes it at once before starting its own.
    let swap: gsap.core.Timeline | null = null;

    const pick = (id: string | null): void => {
      for (const day of days) day.setAttribute('aria-pressed', String(day.dataset.reprintDay === id));
      this.toggleAttribute('data-reprinting', id !== null);
    };

    const reprint = (id: string): void => {
      this.finishEntrance();
      swap?.progress(1);
      const template = requiredElement<HTMLTemplateElement>(this, `template[data-reprint="${id}"]`);
      const item = requiredElement<HTMLElement>(document.importNode(template.content, true), 'li');
      const ticket = requiredElement<HTMLElement>(item, '[data-event]');
      const previous = out?.item ?? null;
      // The old reprint leaves the flow where it lies, so the new one takes its place and the pile doesn't move.
      if (previous) {
        gsap.set(previous, {
          position: 'absolute',
          top: previous.offsetTop,
          left: previous.offsetLeft,
          width: previous.offsetWidth,
          zIndex: -1,
        });
      }
      list.prepend(item);
      out = { id, item };
      pick(id);
      // On a phone the booth is below the calendar: bring it up to watch the ticket come out.
      const { top } = area.getBoundingClientRect();
      if (top < 0 || top > window.innerHeight / 2) area.scrollIntoView({ behavior: this.still ? 'auto' : 'smooth' });
      if (this.still) {
        previous?.remove();
        return;
      }

      swap = gsap
        .timeline()
        .call(() => this.toggleAttribute('data-printing', true))
        .fromTo(
          ticket,
          { y: -(ticket.offsetTop + ticket.offsetHeight), rotation: 0 },
          { y: 0, rotation: Number(ticket.dataset.tilt), duration: REPRINT_S, ease: `steps(${REPRINT_STEPS})` },
        )
        .call(() => this.toggleAttribute('data-printing', false));
      if (previous) {
        swap
          .to(previous, { y: 24, opacity: 0, duration: REPRINT_S, ease: 'power1.in' }, 0)
          .call(() => previous.remove());
      } else {
        // The new ticket pushed the three down: they start where they were and slide down to make room.
        const shift = pile[0].offsetTop - item.offsetTop;
        swap.fromTo(pile, { y: -shift }, { y: 0, duration: PILE_SHIFT_S, ease: 'power2.out' }, 0);
      }
    };

    const takeBack = (): void => {
      if (!out) return;
      swap?.progress(1);
      const { id, item } = out;
      out = null;
      // "Back to what's next" hides once pressed, so focus goes back to the day that was picked.
      if (document.activeElement === back) {
        days.find((day) => day.dataset.reprintDay === id)?.focus({ preventScroll: true });
      }
      pick(null);
      if (this.still) {
        item.remove();
        return;
      }

      const ticket = requiredElement<HTMLElement>(item, '[data-event]');
      const shift = pile[0].offsetTop - item.offsetTop;
      swap = gsap
        .timeline()
        .call(() => this.toggleAttribute('data-printing', true))
        .to(ticket, {
          y: -(ticket.offsetTop + ticket.offsetHeight),
          rotation: 0,
          duration: REPRINT_S,
          ease: `steps(${REPRINT_STEPS})`,
        })
        .call(() => this.toggleAttribute('data-printing', false))
        .to(pile, { y: -shift, duration: PILE_SHIFT_S, ease: 'power2.inOut' })
        // With the reprint gone, the pile sits exactly where the slide left it.
        .call(() => {
          item.remove();
          gsap.set(pile, { y: 0 });
        });
    };

    for (const day of days) {
      const id = requiredData(day, 'reprintDay');
      day.addEventListener('click', () => (out?.id === id ? takeBack() : reprint(id)));
    }
    back.addEventListener('click', takeBack);
  }
}

customElements.define('coming-up', ComingUp);
