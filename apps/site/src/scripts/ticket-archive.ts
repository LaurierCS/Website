/**
 * Opens and closes the ticket archive ("All events"). The <dialog> already closes on Escape and keeps focus
 * inside; this adds the open and Close buttons, and closing on a click outside it.
 */
import { requiredElement } from '../lib/dom';

class TicketArchive extends HTMLElement {
  connectedCallback(): void {
    const dialog = requiredElement<HTMLDialogElement>(this, 'dialog');
    requiredElement<HTMLButtonElement>(this, '[data-archive-open]').addEventListener('click', () => dialog.showModal());
    requiredElement<HTMLButtonElement>(this, '[data-archive-close]').addEventListener('click', () => dialog.close());
    // A click on the dialog itself, not on anything in it, is a click on the dimmed page around it.
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
}

customElements.define('ticket-archive', TicketArchive);
