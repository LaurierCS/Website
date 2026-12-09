/**
 * Runs the desktop's poll window (see `lib/poll-widget.ts`), sending votes to the `hero` function and watching the
 * poll live. Where it sends and listens comes from the desktop's markup (`data-desktop-link`).
 */
import { deviceStorage, requiredElement } from '../lib/dom';
import { readDesktopLink, sendVote } from '../lib/hero-api';
import { pageLive } from '../lib/live';
import { wirePoll } from '../lib/poll-widget';

class PollWindow extends HTMLElement {
  connectedCallback(): void {
    const link = readDesktopLink(requiredElement<HTMLElement>(document, '[data-desktop-link]'));
    const live = pageLive(link.supabaseUrl, link.anonKey);
    wirePoll(this, {
      storage: deviceStorage(),
      vote: (optionId) => sendVote(link.endpoint, optionId),
      watch: live.watchPoll,
      now: () => new Date(),
    });
  }
}

customElements.define('poll-window', PollWindow);
