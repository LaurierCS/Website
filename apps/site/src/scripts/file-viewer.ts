/**
 * Runs Photos and Slides, the windows a folder's file opens in (see `lib/viewer-widget.ts`).
 */
import { wireViewer } from '../lib/viewer-widget';

class FileViewer extends HTMLElement {
  connectedCallback(): void {
    wireViewer(this);
  }
}

customElements.define('file-viewer', FileViewer);
