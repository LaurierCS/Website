/**
 * Runs the game window's screen (see `lib/games/screen.ts`). Each game's code loads the first time it's started,
 * so the home page doesn't carry four games nobody has asked for yet. The mascots come from the markup
 * (`data-art-*`) and the colours from the site's tokens.
 */
import { deviceStorage, requiredData } from '../lib/dom';
import type { GameId } from '../lib/games/game';
import { wireScreen } from '../lib/games/screen';
import { type Cartridge, GAME_COLORS, type GameColors } from '../lib/games/session';

const CARTRIDGES: Readonly<Record<GameId, () => Promise<Cartridge>>> = {
  'coco-hop': async () => (await import('./games/coco-hop')).cartridge,
  'coco-flap': async () => (await import('./games/coco-flap')).cartridge,
  'krill-crossing': async () => (await import('./games/krill-crossing')).cartridge,
  'doug-launch': async () => (await import('./games/doug-launch')).cartridge,
};

function picture(src: string): HTMLImageElement {
  const image = new Image();
  image.src = src;
  return image;
}

function brandColors(): GameColors {
  const styles = getComputedStyle(document.documentElement);
  const read = (token: string) => styles.getPropertyValue(token).trim();
  return {
    pink: read(GAME_COLORS.pink),
    orange: read(GAME_COLORS.orange),
    yellow: read(GAME_COLORS.yellow),
    sky: read(GAME_COLORS.sky),
    blue: read(GAME_COLORS.blue),
    board: read(GAME_COLORS.board),
    chip: read(GAME_COLORS.chip),
    line: read(GAME_COLORS.line),
    muted: read(GAME_COLORS.muted),
    paper: read(GAME_COLORS.paper),
    live: read(GAME_COLORS.live),
    raised: read(GAME_COLORS.raised),
    ink: read(GAME_COLORS.ink),
    pinkInk: read(GAME_COLORS.pinkInk),
    orangeInk: read(GAME_COLORS.orangeInk),
    yellowInk: read(GAME_COLORS.yellowInk),
    blueInk: read(GAME_COLORS.blueInk),
  };
}

class ArcadeScreen extends HTMLElement {
  connectedCallback(): void {
    const dialog = this.closest('dialog');
    if (!dialog) throw new Error('arcade-screen belongs inside the game window.');
    wireScreen(this, dialog, {
      load: (game) => CARTRIDGES[game](),
      frame: (callback) => requestAnimationFrame(callback),
      cancelFrame: (id) => cancelAnimationFrame(id),
      context: (canvas) => canvas.getContext('2d'),
      pixelRatio: () => Math.min(2, window.devicePixelRatio || 1),
      storage: deviceStorage(),
      coarse: window.matchMedia('(pointer: coarse)').matches,
      art: {
        coco: picture(requiredData(this, 'artCoco')),
        krill: picture(requiredData(this, 'artKrill')),
        doug: picture(requiredData(this, 'artDoug')),
      },
      colors: brandColors(),
      seed: () => Math.floor(Math.random() * 2 ** 31),
      now: () => performance.now(),
    });
  }
}

customElements.define('arcade-screen', ArcadeScreen);
