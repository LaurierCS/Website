/**
 * Opens an event photo big when it's clicked: the photo, described for screen readers, with its description as
 * the caption (`ImageViewer`).
 */
import { requiredData } from '../lib/dom';
import { imageViewer } from './image-viewer';

class PhotoGrid extends HTMLElement {
  connectedCallback(): void {
    const viewer = imageViewer(this);
    this.addEventListener('click', (event) => {
      const photo = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-photo]') : null;
      if (!photo) return;
      const alt = requiredData(photo, 'alt');
      // Nothing waits on it: the viewer opens itself once the photo is ready.
      void viewer.show({ src: requiredData(photo, 'photo'), alt, caption: alt });
    });
  }
}

customElements.define('photo-grid', PhotoGrid);
