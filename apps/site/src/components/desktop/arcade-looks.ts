/**
 * arcade.exe's looks for each game. A cartridge's shell is in its game's accent. Inside the handheld arcade.exe
 * turns into beside a standing call, arcade.exe carries the game picked (`data-game`) and each part for one game,
 * its cartridge in the slot and its title on the screen, shows only while that game is picked.
 */
import type { ArcadeAccent } from '../../content/arcade';
import type { GameId } from '../../lib/games/game';

/** A cartridge's shell, and its glow when picked (the text colour, which the glow uses). */
export const CARTRIDGE_SHELL: Readonly<Record<ArcadeAccent, string>> = {
  orange: 'bg-orange text-orange',
  sky: 'bg-sky text-sky',
  yellow: 'bg-yellow text-yellow',
  pink: 'bg-pink text-pink',
};

/** Shows something only while `game` is the one picked. */
export const WHILE_PICKED: Readonly<Record<GameId, string>> = {
  'coco-hop': 'hidden group-data-[game=coco-hop]/arcade:flex',
  'coco-flap': 'hidden group-data-[game=coco-flap]/arcade:flex',
  'krill-crossing': 'hidden group-data-[game=krill-crossing]/arcade:flex',
  'doug-launch': 'hidden group-data-[game=doug-launch]/arcade:flex',
};

/** A game's name on the handheld's screen, in its accent. */
export const SCREEN_NAME: Readonly<Record<ArcadeAccent, string>> = {
  orange: 'text-orange',
  sky: 'text-sky',
  yellow: 'text-yellow',
  pink: 'text-pink',
};
