/**
 * Runs doodle.exe's LCS Paint window (see `lib/paint-widget.ts`), saving strokes through the `hero` function and
 * keeping the board live. It waits until the window first opens, so only people with the board open join it (and
 * count in "3 drawing"). Where it sends and listens comes from the desktop's markup (`data-desktop-link`).
 */
import { readWindowChange, WINDOW_EVENT } from '../lib/desktop-windows';
import { requiredElement } from '../lib/dom';
import { readDesktopLink, sendStroke } from '../lib/hero-api';
import { pageLive } from '../lib/live';
import { wirePaint } from '../lib/paint-widget';

class PaintBoard extends HTMLElement {
  connectedCallback(): void {
    const wire = (event: Event) => {
      if (!readWindowChange(event)?.shown) return;
      this.removeEventListener(WINDOW_EVENT, wire);
      const link = readDesktopLink(requiredElement<HTMLElement>(document, '[data-desktop-link]'));
      const live = pageLive(link.supabaseUrl, link.anonKey);
      wirePaint(this, {
        send: (stroke) => sendStroke(link.endpoint, stroke),
        join: live.joinBoard,
        coarse: window.matchMedia('(pointer: coarse)').matches,
        me: crypto.randomUUID(),
      });
    };
    this.addEventListener(WINDOW_EVENT, wire);
  }
}

customElements.define('paint-board', PaintBoard);
