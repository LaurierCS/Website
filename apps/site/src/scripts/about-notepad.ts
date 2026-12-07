/**
 * Opens and closes about.txt's Notepad window on the desktop. The <dialog> already closes on Escape, keeps focus
 * inside and gives it back to about.txt; this adds the about.txt and close buttons, closing on a tap beside the
 * window and when its link to the team is followed, and keeps about.txt selected while its window is open.
 */
import { requiredElement } from '../lib/dom';

class AboutNotepad extends HTMLElement {
  connectedCallback(): void {
    const dialog = requiredElement<HTMLDialogElement>(this, 'dialog');
    const openButton = requiredElement<HTMLButtonElement>(this, '[data-notepad-open]');
    const closeButton = requiredElement<HTMLButtonElement>(this, '[data-notepad-close]');

    openButton.addEventListener('click', () => {
      dialog.showModal();
      openButton.toggleAttribute('data-open', true);
    });
    closeButton.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => openButton.toggleAttribute('data-open', false));

    dialog.addEventListener('click', (event) => {
      // A click on the dialog itself, not on anything in it, is a tap on the dimmed page beside the window.
      const followedLink = event.target instanceof Element && event.target.closest('a[href]');
      if (event.target === dialog || followedLink) dialog.close();
    });
  }
}

customElements.define('about-notepad', AboutNotepad);
