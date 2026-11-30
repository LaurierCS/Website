/**
 * The event page's Share button: the device's share sheet where there is one (phones), otherwise the page's link
 * copied, with a note beside the button for a moment (also read out to screen readers). The note's words come from
 * the page (`data-copied-text`), so the copy stays in one place.
 */
import { requiredElement } from '../lib/dom';

// Long enough to read, short enough not to linger.
const COPIED_MS = 1800;

class EventShare extends HTMLElement {
  connectedCallback(): void {
    const button = requiredElement<HTMLButtonElement>(this, '[data-share]');
    const status = requiredElement<HTMLElement>(this, '[data-share-status]');
    const title = this.dataset.title ?? document.title;
    const copiedText = this.dataset.copiedText ?? '';

    button.addEventListener('click', async () => {
      const url = location.href;
      if (navigator.share) {
        // Closing the share sheet without sharing rejects; there is nothing to do about that.
        await navigator.share({ title, url }).catch(() => undefined);
        return;
      }
      await navigator.clipboard.writeText(url);
      status.textContent = copiedText;
      window.setTimeout(() => {
        status.textContent = '';
      }, COPIED_MS);
    });
  }
}

customElements.define('event-share', EventShare);
