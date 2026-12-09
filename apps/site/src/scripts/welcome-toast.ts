/** Runs the desktop's welcome notification (see `lib/welcome-toast.ts`). Side by side is the `desk:` breakpoint. */
import { deviceStorage } from '../lib/dom';
import { wireWelcome } from '../lib/welcome-toast';

class WelcomeToast extends HTMLElement {
  connectedCallback(): void {
    wireWelcome(this, {
      storage: deviceStorage(),
      wide: () => window.matchMedia('(min-width: 75rem)').matches,
      later: (run, ms) => void window.setTimeout(run, ms),
      now: () => Date.now(),
      forced: new URLSearchParams(window.location.search).has('welcome'),
    });
  }
}

customElements.define('welcome-toast', WelcomeToast);
