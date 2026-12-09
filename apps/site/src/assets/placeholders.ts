/**
 * Stand-in pictures, used until the final art replaces them: the couch beside the team credits and the popcorn
 * on its arm. They're kept apart from the brand images in `brand.ts`, so it's clear they aren't part of the
 * brand set yet. Replacing one is swapping its file.
 */
import couchCushion from './placeholders/couch-cushion.png';
import couchFrame from './placeholders/couch-frame.png';
import popcorn from './placeholders/popcorn.png';

/**
 * The couch, in two layers drawn on the same canvas: the seat cushions, which the mascots sit on, and the frame
 * (its back and arms), drawn over them so they sink in behind its back. Both are drawn with the popcorn's arm on
 * the left; the couch shows them turned round.
 */
export const COUCH = { cushion: couchCushion, frame: couchFrame } as const;

/** The bucket of popcorn on the couch's arm. */
export const POPCORN = popcorn;
