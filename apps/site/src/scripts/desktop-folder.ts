/**
 * Runs each folder window on the desktop, drafts and the Recycle Bin (see `lib/folder-widget.ts`).
 */
import { wireFolder } from '../lib/folder-widget';

class DesktopFolder extends HTMLElement {
  connectedCallback(): void {
    wireFolder(this);
  }
}

customElements.define('desktop-folder', DesktopFolder);
