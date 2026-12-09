/**
 * Runs arcade.exe's cartridges (see `lib/arcade-widget.ts`), keeping its start button in step with the game
 * running in the desktop's windows.
 */
import { wireArcade } from '../lib/arcade-widget';
import { readWindowsChange, WINDOWS_EVENT } from '../lib/desktop-windows';
import { deviceStorage } from '../lib/dom';

class ArcadeCabinet extends HTMLElement {
  connectedCallback(): void {
    const desktop = this.closest('[data-desktop-windows]');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const tokens = getComputedStyle(document.documentElement);
    const ms = (name: string) => Number.parseFloat(tokens.getPropertyValue(name)) || 0;
    const timing = { fly: ms('--dur-flight'), insert: ms('--dur-insert') };
    wireArcade(this, {
      storage: deviceStorage(),
      watch: (listener) =>
        desktop?.addEventListener(WINDOWS_EVENT, (event) => listener(readWindowsChange(event)?.game ?? null)),
      flight: () => (reduced.matches ? null : timing),
    });
  }
}

customElements.define('arcade-cabinet', ArcadeCabinet);
