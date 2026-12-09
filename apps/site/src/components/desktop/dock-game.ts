/**
 * The game running in the dock: its button carries which one (`data-game`, set as the game starts), and each of
 * these shows only the parts for that game, its cartridge and its name.
 */
import type { ArcadeAccent } from '../../content/arcade';
import type { GameId } from '../../lib/games/game';

/** Shows something only while the dock's game button holds `game`. */
export const WHILE_PLAYING: Readonly<Record<GameId, string>> = {
  'coco-hop': 'hidden in-data-[game=coco-hop]:flex',
  'coco-flap': 'hidden in-data-[game=coco-flap]:flex',
  'krill-crossing': 'hidden in-data-[game=krill-crossing]:flex',
  'doug-launch': 'hidden in-data-[game=doug-launch]:flex',
};

/** A cartridge's shell in the dock, in its game's accent, as on arcade.exe. */
export const DOCK_SHELL: Readonly<Record<ArcadeAccent, string>> = {
  orange: 'bg-orange',
  sky: 'bg-sky',
  yellow: 'bg-yellow',
  pink: 'bg-pink',
};
