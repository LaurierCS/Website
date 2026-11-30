/**
 * An event page's left column on a computer (poster, buttons, facts) stays in view as the page scrolls. When it's
 * taller than the screen, it first scrolls up with the page until its bottom is in view, then stays there; so all
 * of it can be seen after scrolling only as far as it's too tall. It does that by sticking at a negative top (the
 * screen's height less its own, less a margin), worked out again whenever either changes. On a phone the column
 * isn't a box of its own, so nothing changes there.
 */

// The gap kept above the column (under the site's header) and below it.
const TOP_PX = 80;
const BOTTOM_PX = 16;

class EventSide extends HTMLElement {
  connectedCallback(): void {
    const place = () => {
      this.style.top = `${Math.min(TOP_PX, window.innerHeight - this.offsetHeight - BOTTOM_PX)}px`;
    };
    new ResizeObserver(place).observe(this);
    window.addEventListener('resize', place);
  }
}

customElements.define('event-side', EventSide);
